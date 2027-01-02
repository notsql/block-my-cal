import type { Database } from "@bmc/db";
import { newId } from "@bmc/db/lib/id";
import { event } from "@bmc/db/schema/event";
import type { FormItemKind } from "@bmc/models/form-item";
import { call } from "@orpc/server";
import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { appRouter } from "../../src/router";
import type { TestUser } from "../helpers/db";
import {
  contextFor,
  createTestDb,
  createUser,
  eventSettings,
  insertEvent,
  insertMember,
} from "../helpers/db";
import { takesEventLock } from "../helpers/event-lock";
import type { NewItem } from "../helpers/form";
import { addItem, getForm } from "../helpers/form";
import {
  interviewsAt,
  lastEmailedToken,
  setUpBookableEvent,
  slot,
} from "../helpers/guest";

const ITEM_ID = /^itm_[0-9a-hjkmnp-tv-z]{26}$/u;
// Far enough ahead that the slots stay in the future.
const DAY = "2099-01-11";
const PATTERN = String.raw`^[A-Za-z]\d{7}[A-Za-z]$`;
const NOT_FOUND = { code: "NOT_FOUND" };

describe("form controller", () => {
  let db: Database;
  let alice: TestUser;
  let eventId: string;
  let slug: string;
  let techId: string;

  const add = async (item: NewItem = {}) =>
    await addItem(db, alice, eventId, item);

  const update = async (itemId: string, item: NewItem) =>
    await call(
      appRouter.form.update,
      { eventId, itemId, kind: "short_text", label: "Question", ...item },
      { context: contextFor(db, alice) }
    );

  const remove = async (itemId: string) =>
    await call(
      appRouter.form.remove,
      { eventId, itemId },
      { context: contextFor(db, alice) }
    );

  const move = async (itemId: string, afterId: string | null) =>
    await call(
      appRouter.form.move,
      { eventId, itemId, afterId },
      { context: contextFor(db, alice) }
    );

  const labels = async () =>
    (await getForm(db, alice, eventId)).map(({ label }) => label);

  const book = async (
    email: string,
    time: string,
    answers: { itemId: string; value: boolean | string | string[] }[]
  ) =>
    await call(
      appRouter.guestBooking.submit,
      {
        slug,
        name: "Gina",
        email,
        teamIds: [techId],
        times: interviewsAt(slot(time, DAY)),
        answers,
      },
      { context: contextFor(db, null) }
    );

  // An item on another event that Alice also organises.
  const addElsewhere = async () => {
    const other = await insertEvent(db);
    await insertMember(db, {
      eventId: other.id,
      user: alice,
      role: "organiser",
      status: "active",
    });

    return await addItem(db, alice, other.id, { label: "Elsewhere" });
  };

  // Builds a form from labels, those in capitals being sections, and gives each one's ID.
  const build = async (...wanted: string[]) => {
    const ids: Record<string, string> = {};

    for (const label of wanted) {
      const kind: FormItemKind =
        label === label.toUpperCase() ? "section" : "short_text";
      // biome-ignore lint/performance/noAwaitInLoops: each goes after the one before.
      ids[label] = (await add({ kind, label })).id;
    }

    return (label: string): string => {
      const id = ids[label];

      if (id === undefined) {
        throw new Error(`No item is labelled "${label}"`);
      }

      return id;
    };
  };

  beforeEach(async () => {
    db = await createTestDb();
    ({ alice, eventId, slug, techId } = await setUpBookableEvent(
      db,
      { startsOn: DAY, endsOn: "2099-01-12" },
      DAY
    ));
  });

  describe("access", () => {
    it("lets a host edit the form", async () => {
      const bob = await createUser(db, "bob");
      await insertMember(db, {
        eventId,
        user: bob,
        role: "host",
        status: "active",
      });

      const created = await addItem(db, bob, eventId, { label: "Year" });

      expect(await getForm(db, bob, eventId)).toEqual([created]);
    });

    it("hides the form from someone who is not on the event", async () => {
      const bob = await createUser(db, "bob");
      const { id: itemId } = await add();
      const context = { context: contextFor(db, bob) };
      const item = { kind: "short_text", label: "Changed" } as const;

      await expect(
        call(appRouter.form.get, { eventId }, context)
      ).rejects.toMatchObject(NOT_FOUND);
      await expect(
        call(appRouter.form.create, { eventId, ...item }, context)
      ).rejects.toMatchObject(NOT_FOUND);
      await expect(
        call(appRouter.form.update, { eventId, itemId, ...item }, context)
      ).rejects.toMatchObject(NOT_FOUND);
      await expect(
        call(appRouter.form.move, { eventId, itemId, afterId: null }, context)
      ).rejects.toMatchObject(NOT_FOUND);
      await expect(
        call(appRouter.form.remove, { eventId, itemId }, context)
      ).rejects.toMatchObject(NOT_FOUND);
      expect(await labels()).toEqual(["Question"]);
    });
  });

  describe("get", () => {
    it("is empty for an event with no questions", async () => {
      expect(await getForm(db, alice, eventId)).toEqual([]);
    });

    it("counts the guests who answered each question", async () => {
      const section = await add({ kind: "section", label: "About you" });
      const year = await add({ label: "Year" });
      const vegan = await add({ kind: "yes_no", label: "Vegan" });
      await book("gina@example.com", "01:00", [
        { itemId: year.id, value: "Two" },
        { itemId: vegan.id, value: false },
      ]);
      await book("hal@example.com", "01:30", [
        { itemId: year.id, value: " " },
        { itemId: vegan.id, value: true },
      ]);

      const form = await getForm(db, alice, eventId);

      expect(form.map(({ id, answerCount }) => [id, answerCount])).toEqual([
        [section.id, 0],
        [year.id, 1],
        [vegan.id, 2],
      ]);
    });
  });

  describe("create", () => {
    it("returns the new item, with what was left out filled in", async () => {
      const created = await add({ label: " Year of study " });

      expect(created).toEqual({
        id: expect.stringMatching(ITEM_ID),
        kind: "short_text",
        label: "Year of study",
        description: "",
        options: [],
        pattern: "",
        patternMessage: "",
        allowOther: false,
        required: false,
        answerCount: 0,
      });
    });

    it("stores every field", async () => {
      const item = {
        kind: "multi_choice",
        label: "Diet",
        description: "Tick all that apply",
        options: ["Vegan", "Halal"],
        required: true,
      } as const;

      const created = await add({ ...item, options: [...item.options] });

      expect(created).toMatchObject(item);
      expect(await getForm(db, alice, eventId)).toEqual([created]);
    });

    it("adds at the end, at the very start or after another item", async () => {
      const first = await add({ label: "First" });
      await add({ label: "Last" });
      await add({ label: "Start", afterId: null });
      await add({ label: "Second", afterId: first.id });

      expect(await labels()).toEqual(["Start", "First", "Second", "Last"]);
    });

    it("refuses to go after an item that is not on the event", async () => {
      const elsewhere = await addElsewhere();

      await expect(add({ afterId: elsewhere.id })).rejects.toMatchObject(
        NOT_FOUND
      );
      await expect(add({ afterId: newId("itm") })).rejects.toMatchObject(
        NOT_FOUND
      );
      expect(await labels()).toEqual([]);
    });

    it("refuses a choice question without options", async () => {
      await expect(add({ kind: "single_choice" })).rejects.toMatchObject({
        code: "BAD_REQUEST",
      });
    });

    it("has no limit on the number of items", async () => {
      const wanted = Array.from({ length: 150 }, (_, index) => `q${index}`);

      await build(...wanted);

      expect(await labels()).toEqual(wanted);
    });
  });

  describe("update", () => {
    it("replaces the fields, keeping the item's place", async () => {
      const idOf = await build("one", "two", "three");

      const updated = await update(idOf("two"), {
        kind: "single_choice",
        label: "Shirt size",
        description: "Unisex",
        options: ["Small", "Large"],
        required: true,
      });

      expect(updated).toEqual({
        id: idOf("two"),
        kind: "single_choice",
        label: "Shirt size",
        description: "Unisex",
        options: ["Small", "Large"],
        pattern: "",
        patternMessage: "",
        allowOther: false,
        required: true,
        answerCount: 0,
      });
      expect((await getForm(db, alice, eventId))[1]).toEqual(updated);
      expect(await labels()).toEqual(["one", "Shirt size", "three"]);
    });

    it("renames a section", async () => {
      const idOf = await build("A", "a1");

      await update(idOf("A"), { kind: "section", label: "About you" });

      expect(await labels()).toEqual(["About you", "a1"]);
    });

    it.each([
      ["a section to a question", "section", "short_text"],
      ["a question to a section", "short_text", "section"],
    ] as const)("refuses to change %s", async (_case, from, to) => {
      const { id } = await add({ kind: from });

      await expect(update(id, { kind: to })).rejects.toMatchObject({
        code: "BAD_REQUEST",
      });
      expect(await getForm(db, alice, eventId)).toMatchObject([{ kind: from }]);
    });

    it("refuses to change the kind of a question that has answers", async () => {
      const { id } = await add({ label: "Year" });
      await book("gina@example.com", "01:00", [{ itemId: id, value: "Two" }]);

      await expect(
        update(id, { kind: "long_text", label: "Year" })
      ).rejects.toMatchObject({ code: "CONFLICT" });
      expect(await getForm(db, alice, eventId)).toMatchObject([
        { kind: "short_text", answerCount: 1 },
      ]);
    });

    it("leaves the answers as they are when an answered question is edited", async () => {
      const { id } = await add({
        kind: "single_choice",
        options: ["Small", "Large"],
      });
      await book("gina@example.com", "01:00", [{ itemId: id, value: "Small" }]);

      const updated = await update(id, {
        kind: "single_choice",
        label: "Shirt size",
        options: ["Medium"],
      });

      expect(updated).toMatchObject({ label: "Shirt size", answerCount: 1 });
      expect(await db.query.guestAnswer.findMany()).toMatchObject([
        { itemId: id, value: "Small" },
      ]);
    });

    it("refuses an item of another event", async () => {
      const elsewhere = await addElsewhere();

      await expect(
        update(elsewhere.id, { label: "Changed" })
      ).rejects.toMatchObject(NOT_FOUND);
      expect(await db.query.formItem.findMany()).toMatchObject([
        { label: "Elsewhere" },
      ]);
    });
  });

  describe("remove", () => {
    it("removes a question with its answers, leaving the others", async () => {
      const idOf = await build("one", "two");
      await book("gina@example.com", "01:00", [
        { itemId: idOf("one"), value: "1" },
        { itemId: idOf("two"), value: "2" },
      ]);

      await remove(idOf("one"));

      expect(await labels()).toEqual(["two"]);
      expect(await db.query.guestAnswer.findMany()).toMatchObject([
        { itemId: idOf("two"), value: "2" },
      ]);
    });

    it("removes a section with its questions and their answers", async () => {
      const idOf = await build("q1", "A", "a1", "a2", "B", "b1");
      await book("gina@example.com", "01:00", [
        { itemId: idOf("q1"), value: "1" },
        { itemId: idOf("a2"), value: "2" },
        { itemId: idOf("b1"), value: "3" },
      ]);

      await remove(idOf("A"));

      expect(await labels()).toEqual(["q1", "B", "b1"]);
      const kept = await db.query.guestAnswer.findMany();
      expect(kept.map(({ itemId }) => itemId).sort()).toEqual(
        [idOf("q1"), idOf("b1")].sort()
      );
    });

    it("removes the last section to the end of the form", async () => {
      const idOf = await build("A", "a1", "B", "b1", "b2");

      await remove(idOf("B"));

      expect(await labels()).toEqual(["A", "a1"]);
    });

    it("refuses an item of another event", async () => {
      const elsewhere = await addElsewhere();

      await expect(remove(elsewhere.id)).rejects.toMatchObject(NOT_FOUND);
      expect(await db.query.formItem.findMany()).toHaveLength(1);
    });

    it("goes with its event", async () => {
      await add();

      await db.delete(event).where(eq(event.id, eventId));

      expect(await db.query.formItem.findMany()).toEqual([]);
    });
  });

  describe("move", () => {
    const FORM = ["q1", "q2", "A", "a1", "a2", "B", "b1", "C"];

    it.each([
      ["a question later", "q1", "q2", "q2 q1 A a1 a2 B b1 C"],
      ["a question earlier", "a2", "A", "q1 q2 A a2 a1 B b1 C"],
      ["a question into another section", "q2", "a1", "q1 A a1 q2 a2 B b1 C"],
      ["a question into an empty section", "a1", "C", "q1 q2 A a2 B b1 C a1"],
      ["a question to the very start", "b1", null, "b1 q1 q2 A a1 a2 B C"],
      ["a section after another", "A", "B", "q1 q2 B b1 A a1 a2 C"],
      [
        "a section after the section holding a question",
        "C",
        "a1",
        "q1 q2 A a1 a2 C B b1",
      ],
      ["a section to the end", "A", "C", "q1 q2 B b1 C A a1 a2"],
      ["a section after the details", "B", null, "q1 q2 B b1 A a1 a2 C"],
      [
        "a section after the details, given one of them",
        "B",
        "q1",
        "q1 q2 B b1 A a1 a2 C",
      ],
    ])("moves %s", async (_case, item, after, expected) => {
      const idOf = await build(...FORM);

      const moved = await move(idOf(item), after === null ? null : idOf(after));

      expect(moved.map(({ label }) => label)).toEqual(expected.split(" "));
      expect(await getForm(db, alice, eventId)).toEqual(moved);
    });

    it.each([
      ["a question after itself", "a1", "a1"],
      ["a section after itself", "A", "A"],
      ["a section after one of its own questions", "A", "a1"],
      ["a question to where it is", "a2", "a1"],
      ["a section to where it is", "B", "A"],
    ])("changes nothing for %s", async (_case, item, after) => {
      const idOf = await build(...FORM);

      const moved = await move(idOf(item), idOf(after));

      expect(moved.map(({ label }) => label)).toEqual(FORM);
      expect(await labels()).toEqual(FORM);
    });

    it("moves a section to the start when no questions come before the first", async () => {
      const idOf = await build("A", "a1", "B", "b1");

      await move(idOf("B"), null);

      expect(await labels()).toEqual(["B", "b1", "A", "a1"]);
    });

    it("refuses items of another event", async () => {
      const elsewhere = await addElsewhere();
      const { id } = await add({ label: "Here" });

      await expect(move(elsewhere.id, null)).rejects.toMatchObject(NOT_FOUND);
      await expect(move(id, elsewhere.id)).rejects.toMatchObject(NOT_FOUND);
      expect(await labels()).toEqual(["Here"]);
    });
  });

  describe("setMessage", () => {
    const setMessage = async (message: string, user = alice) =>
      await call(
        appRouter.form.setMessage,
        { eventId, message },
        { context: contextFor(db, user) }
      );

    const savedMessage = async () =>
      (
        await call(
          appRouter.event.get,
          { eventId },
          { context: contextFor(db, alice) }
        )
      ).formMessage;

    it("saves the message trimmed, and returns it as saved", async () => {
      expect(await savedMessage()).toBe("");

      const saved = await setMessage("  Welcome!\n\nBring ID. \n");

      expect(saved).toEqual({ formMessage: "Welcome!\n\nBring ID." });
      expect(await savedMessage()).toBe("Welcome!\n\nBring ID.");
    });

    it.each(["", " \n "])("removes the message with %j", async (message) => {
      await setMessage("Welcome!");

      expect(await setMessage(message)).toEqual({ formMessage: "" });
      expect(await savedMessage()).toBe("");
    });

    it("lets a host set it", async () => {
      const bob = await createUser(db, "bob");
      await insertMember(db, {
        eventId,
        user: bob,
        role: "host",
        status: "active",
      });

      await setMessage("From Bob", bob);

      expect(await savedMessage()).toBe("From Bob");
    });

    it("refuses someone who is not on the event", async () => {
      const bob = await createUser(db, "bob");
      await setMessage("Welcome!");

      await expect(setMessage("Changed", bob)).rejects.toMatchObject(NOT_FOUND);
      expect(await savedMessage()).toBe("Welcome!");
    });

    it("refuses one that is too long, keeping the one before", async () => {
      await setMessage("Welcome!");

      await expect(setMessage("a".repeat(5001))).rejects.toMatchObject({
        code: "BAD_REQUEST",
      });
      expect(await savedMessage()).toBe("Welcome!");

      await setMessage(`${"a".repeat(5000)} `);
      expect(await savedMessage()).toBe("a".repeat(5000));
    });

    it("stays when the event's settings are saved", async () => {
      await setMessage("Welcome!");

      await call(
        appRouter.event.update,
        {
          eventId,
          ...eventSettings,
          name: "Renamed",
          startsOn: DAY,
          endsOn: "2099-01-12",
        },
        { context: contextFor(db, alice) }
      );

      expect(await savedMessage()).toBe("Welcome!");
    });

    it("reaches guests with the public event and their own booking", async () => {
      await setMessage("Welcome!\nBring ID.");
      await book("gina@example.com", "01:00", []);

      const [found, mine] = await Promise.all([
        call(
          appRouter.event.getPublic,
          { slug },
          { context: contextFor(db, null) }
        ),
        call(
          appRouter.guestBooking.getMine,
          { token: await lastEmailedToken(db) },
          { context: contextFor(db, null) }
        ),
      ]);

      expect(found.formMessage).toBe("Welcome!\nBring ID.");
      expect(mine.event?.formMessage).toBe("Welcome!\nBring ID.");
    });
  });

  describe("answer formats", () => {
    const formats = async () =>
      (await getForm(db, alice, eventId)).map(({ pattern }) => pattern);

    it("are stored, and sent with the form", async () => {
      const created = await add({ pattern: PATTERN });
      await add({ label: "Any text" });

      expect(created.pattern).toBe(PATTERN);
      expect(await formats()).toEqual([PATTERN, ""]);
    });

    it("can be set and cleared", async () => {
      const { id } = await add();

      expect((await update(id, { pattern: PATTERN })).pattern).toBe(PATTERN);
      expect(await formats()).toEqual([PATTERN]);

      expect((await update(id, { pattern: "" })).pattern).toBe("");
      expect(await formats()).toEqual([""]);
    });

    it("keep their own message through create, update and import, only while there is one", async () => {
      const custom = {
        pattern: String.raw`(IS|CS)\d{3}`,
        patternMessage: "Enter a course code",
      };
      const stored = async () =>
        (await getForm(db, alice, eventId)).map(
          ({ pattern, patternMessage }) => ({ pattern, patternMessage })
        );

      const { id } = await add({
        ...custom,
        patternMessage: ` ${custom.patternMessage} `,
      });
      await call(
        appRouter.form.import,
        {
          eventId,
          title: "Imported",
          items: [{ kind: "short_text", label: "Course", ...custom }],
        },
        { context: contextFor(db, alice) }
      );
      expect(await stored()).toEqual([custom, custom]);

      const changed = { ...custom, patternMessage: "Like IS123" };
      await update(id, changed);
      expect(await stored()).toEqual([changed, custom]);

      await update(id, { pattern: "", patternMessage: "Left over" });
      expect(await stored()).toEqual([
        { pattern: "", patternMessage: "" },
        custom,
      ]);
    });

    it("go along when a question is moved", async () => {
      const { id } = await add({ pattern: PATTERN });
      const last = await add();

      const moved = await move(id, last.id);

      expect(moved.map(({ pattern }) => pattern)).toEqual(["", PATTERN]);
    });

    it.each<[string, NewItem]>([
      ["one that could be slow", { pattern: "(a+)+$" }],
      ["one on a paragraph", { kind: "long_text", pattern: PATTERN }],
    ])("refuse %s", async (_case, item) => {
      const { id } = await add();

      await expect(add(item)).rejects.toMatchObject({ code: "BAD_REQUEST" });
      await expect(update(id, item)).rejects.toMatchObject({
        code: "BAD_REQUEST",
      });
      expect(await formats()).toEqual([""]);
    });

    // The web app from before formats, until its own deploy.
    it("need not be sent", async () => {
      const { id } = await add();

      const updated = await update(id, { label: "Year" });

      expect(updated).toMatchObject({ label: "Year", pattern: "" });
    });

    // As the API from before formats stores one, until its own deploy.
    it("are empty for a question stored without one", async () => {
      await db.execute(
        sql`insert into form_item (id, event_id, kind, label, position) values (${newId("itm")}, ${eventId}, 'short_text', 'Year', 0)`
      );

      expect(await formats()).toEqual([""]);
    });
  });

  describe("changes made at the same time", () => {
    it("keeps one clear order when items are added together", async () => {
      const first = await add({ label: "First" });

      await Promise.all([
        add({ label: "a", afterId: first.id }),
        add({ label: "b", afterId: first.id }),
        add({ label: "c" }),
        add({ label: "d" }),
      ]);

      const items = await db.query.formItem.findMany();
      expect(new Set(items.map(({ position }) => position)).size).toBe(5);
      const order = await labels();
      expect(order[0]).toBe("First");
      expect(order.slice(1, 3).sort()).toEqual(["a", "b"]);
      expect(order.slice(3).sort()).toEqual(["c", "d"]);
    });

    it("keeps every section whole when sections are moved together", async () => {
      const idOf = await build("A", "a1", "B", "b1", "C", "c1");

      await Promise.all([
        move(idOf("A"), idOf("C")),
        move(idOf("C"), null),
        move(idOf("B"), idOf("A")),
      ]);

      const order = (await labels()).join(" ");
      expect(order.split(" ")).toHaveLength(6);
      for (const block of ["A a1", "B b1", "C c1"]) {
        expect(order).toContain(block);
      }
    });

    // The database here has one connection, so only the lock itself shows that two requests
    // on their own connections would wait for each other.
    it("makes every change under the event's lock", async () => {
      const idOf = await build("one", "two", "three");
      const item = { kind: "short_text", label: "Changed" } as const;
      const changes = [
        (tx: Database) => addItem(tx, alice, eventId),
        (tx: Database) =>
          call(
            appRouter.form.update,
            { eventId, itemId: idOf("one"), ...item },
            { context: contextFor(tx, alice) }
          ),
        (tx: Database) =>
          call(
            appRouter.form.move,
            { eventId, itemId: idOf("one"), afterId: idOf("two") },
            { context: contextFor(tx, alice) }
          ),
        (tx: Database) =>
          call(
            appRouter.form.remove,
            { eventId, itemId: idOf("three") },
            { context: contextFor(tx, alice) }
          ),
      ];

      for (const change of changes) {
        // biome-ignore lint/performance/noAwaitInLoops: one transaction at a time.
        expect(await takesEventLock(db, eventId, change)).toBe(true);
      }
    });
  });
});
