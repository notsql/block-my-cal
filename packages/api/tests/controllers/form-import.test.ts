import type { Database } from "@bmc/db";
import type { PGlite } from "@electric-sql/pglite";
import { call } from "@orpc/server";
import { beforeEach, describe, expect, it } from "vitest";

import { appRouter } from "../../src/router";
import type { TestUser } from "../helpers/db";
import {
  contextFor,
  createTestDbWithClient,
  createUser,
  insertMember,
} from "../helpers/db";
import { runAsLockIsTaken, takesEventLock } from "../helpers/event-lock";
import type { NewItem } from "../helpers/form";
import { addItem, getForm } from "../helpers/form";
import { interviewsAt, setUpBookableEvent, slot } from "../helpers/guest";

const ITEM_ID = /^itm_[0-9a-hjkmnp-tv-z]{26}$/u;
// Far enough ahead that the slots stay in the future.
const DAY = "2099-01-11";
const TITLE = "Club sign-up";
const BAD_REQUEST = { code: "BAD_REQUEST" };

type ImportedItem = Omit<NewItem, "afterId">;

const question = (label: string): ImportedItem => ({ label });
const section = (label: string): ImportedItem => ({ kind: "section", label });

describe("form.import", () => {
  let client: PGlite;
  let db: Database;
  let alice: TestUser;
  let eventId: string;
  let slug: string;
  let techId: string;

  const add = async (item: NewItem = {}) =>
    await addItem(db, alice, eventId, item);

  const importItems = async (
    items: ImportedItem[],
    {
      as = alice,
      message,
      on = db,
      title = TITLE,
    }: {
      as?: TestUser;
      message?: string;
      on?: Database;
      title?: string;
    } = {}
  ) =>
    await call(
      appRouter.form.import,
      {
        eventId,
        title,
        ...(message === undefined ? {} : { message }),
        items: items.map((item) => ({
          kind: "short_text" as const,
          label: "Question",
          ...item,
        })),
      },
      { context: contextFor(on, as) }
    );

  const form = async () => await getForm(db, alice, eventId);

  const labels = async () => (await form()).map(({ label }) => label);

  const savedMessage = async () =>
    (
      await call(
        appRouter.event.get,
        { eventId },
        { context: contextFor(db, alice) }
      )
    ).formMessage;

  beforeEach(async () => {
    ({ client, db } = await createTestDbWithClient());
    ({ alice, eventId, slug, techId } = await setUpBookableEvent(
      db,
      { startsOn: DAY, endsOn: "2099-01-12" },
      DAY
    ));
  });

  it("stores the items with every field, and returns them as the form shows them", async () => {
    const added = await importItems([
      { label: " Student number ", description: "On your card" },
      {
        kind: "multi_choice",
        label: "Diet",
        options: ["Vegan", "Halal"],
        required: true,
      },
    ]);

    expect(added).toEqual([
      {
        id: expect.stringMatching(ITEM_ID),
        kind: "short_text",
        label: "Student number",
        description: "On your card",
        options: [],
        pattern: "",
        patternMessage: "",
        allowOther: false,
        required: false,
        answerCount: 0,
      },
      {
        id: expect.stringMatching(ITEM_ID),
        kind: "multi_choice",
        label: "Diet",
        description: "",
        options: ["Vegan", "Halal"],
        pattern: "",
        patternMessage: "",
        allowOther: false,
        required: true,
        answerCount: 0,
      },
    ]);
    expect(await form()).toEqual(added);
  });

  it("adds at the end, in the order given", async () => {
    await add({ label: "First" });
    const gone = await add({ label: "Gone" });
    await add({ label: "Second" });
    await call(
      appRouter.form.remove,
      { eventId, itemId: gone.id },
      { context: contextFor(db, alice) }
    );

    await importItems(["z", "a", "m"].map(question));
    await add({ label: "Last" });

    expect(await labels()).toEqual(["First", "Second", "z", "a", "m", "Last"]);
  });

  it("can be done again, adding a second copy", async () => {
    await importItems([question("Year")]);
    await importItems([question("Year")]);

    expect(await labels()).toEqual(["Year", "Year"]);
  });

  describe("the section for the imported questions", () => {
    it("heads them with the form's title when the form already has a section", async () => {
      await add(section("About you"));
      await add({ label: "Year" });

      const added = await importItems([question("a"), question("b")], {
        title: `  ${TITLE} `,
      });

      expect(added.map(({ label }) => label)).toEqual([TITLE, "a", "b"]);
      expect(added[0]).toEqual({
        id: expect.stringMatching(ITEM_ID),
        kind: "section",
        label: TITLE,
        description: "",
        options: [],
        pattern: "",
        patternMessage: "",
        allowOther: false,
        required: false,
        answerCount: 0,
      });
      expect(await labels()).toEqual(["About you", "Year", TITLE, "a", "b"]);
      expect((await form()).slice(2)).toEqual(added);
    });

    it("is added even when a later imported item is a section", async () => {
      await add(section("About you"));

      await importItems([question("a"), section("More"), question("b")]);

      expect(await labels()).toEqual(["About you", TITLE, "a", "More", "b"]);
    });

    it("is not added when the imported items start with a section", async () => {
      await add(section("About you"));

      const added = await importItems([section("More"), question("a")]);

      expect(added.map(({ label }) => label)).toEqual(["More", "a"]);
      expect(await labels()).toEqual(["About you", "More", "a"]);
    });

    it("is not added when the form has questions but no section", async () => {
      await add({ label: "Year" });

      await importItems([question("a"), section("More")]);

      expect(await labels()).toEqual(["Year", "a", "More"]);
    });

    it("is judged on the form as it is once it has the event's lock", async () => {
      const { id } = await add({ label: "About you" });
      runAsLockIsTaken(
        client,
        eventId,
        "update form_item set kind = 'section' where id = $1",
        [id]
      );

      await importItems([question("a")]);

      expect(await labels()).toEqual(["About you", TITLE, "a"]);
    });
  });

  it("leaves the items already there and their answers as they were", async () => {
    await add(section("About you"));
    const year = await add({ label: "Year", required: true });
    await call(
      appRouter.guestBooking.submit,
      {
        slug,
        name: "Gina",
        email: "gina@example.com",
        teamIds: [techId],
        times: interviewsAt(slot("01:00", DAY)),
        answers: [{ itemId: year.id, value: "Two" }],
      },
      { context: contextFor(db, null) }
    );
    const before = await form();

    await importItems([{ label: "Shoe size", required: true }]);

    expect(before[1]?.answerCount).toBe(1);
    expect((await form()).slice(0, 2)).toEqual(before);
    expect(await db.query.guestAnswer.findMany()).toMatchObject([
      { itemId: year.id, value: "Two" },
    ]);
  });

  it("lets a host import", async () => {
    const bob = await createUser(db, "bob");
    await insertMember(db, {
      eventId,
      user: bob,
      role: "host",
      status: "active",
    });

    await importItems([question("a")], { as: bob });

    expect(await labels()).toEqual(["a"]);
  });

  it("refuses someone who is not on the event", async () => {
    const bob = await createUser(db, "bob");

    await expect(
      importItems([question("a")], { as: bob })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(await labels()).toEqual([]);
  });

  it.each<[string, ImportedItem]>([
    ["a blank label", { label: "  " }],
    ["a choice without options", { kind: "single_choice" }],
    ["repeated options", { kind: "multi_choice", options: ["Vegan", "Vegan"] }],
    ["a slow answer format", { pattern: "(a+)+" }],
    ["a required section", { kind: "section", required: true }],
  ])("stores nothing when one item has %s", async (_case, bad) => {
    await add({ label: "Year" });

    await expect(
      importItems([question("a"), bad, question("b")])
    ).rejects.toMatchObject(BAD_REQUEST);
    expect(await labels()).toEqual(["Year"]);
  });

  it("takes 1 to 500 items", async () => {
    const wanted = Array.from({ length: 501 }, (_, index) => `q${index}`);

    await expect(importItems([])).rejects.toMatchObject(BAD_REQUEST);
    await expect(importItems(wanted.map(question))).rejects.toMatchObject(
      BAD_REQUEST
    );
    expect(await labels()).toEqual([]);

    await importItems(wanted.slice(0, 500).map(question));
    expect(await labels()).toEqual(wanted.slice(0, 500));
  });

  it("takes a title of 1 to 500 characters, once trimmed", async () => {
    await add(section("About you"));

    await expect(
      importItems([question("a")], { title: "  " })
    ).rejects.toMatchObject(BAD_REQUEST);
    await expect(
      importItems([question("a")], { title: "t".repeat(501) })
    ).rejects.toMatchObject(BAD_REQUEST);
    expect(await labels()).toEqual(["About you"]);

    await importItems([question("a")], { title: ` ${"t".repeat(500)} ` });
    expect(await labels()).toEqual(["About you", "t".repeat(500), "a"]);
  });

  it("is made under the event's lock", async () => {
    expect(
      await takesEventLock(db, eventId, (tx) =>
        importItems([question("a")], { on: tx })
      )
    ).toBe(true);
  });

  describe("the form message", () => {
    it("is saved trimmed, in place of the one before, with only the items returned", async () => {
      await importItems([question("a")], { message: "Before" });

      const added = await importItems([question("b")], {
        message: "  Welcome!\n\nBring ID. \n",
      });

      expect(added).toEqual((await form()).slice(1));
      expect(await labels()).toEqual(["a", "b"]);
      expect(await savedMessage()).toBe("Welcome!\n\nBring ID.");
    });

    it("is left as it was when none is given", async () => {
      await importItems([question("a")], { message: "Welcome!" });

      await importItems([question("b")]);

      expect(await savedMessage()).toBe("Welcome!");
    });

    it("can be imported alone, which adds no section", async () => {
      await add(section("About you"));

      expect(await importItems([], { message: "Welcome!" })).toEqual([]);

      expect(await savedMessage()).toBe("Welcome!");
      expect(await labels()).toEqual(["About you"]);
    });

    it.each([
      ["empty", ""],
      ["blank", " \n "],
      ["longer than 5000 characters", "a".repeat(5001)],
    ])("is refused when %s, and nothing is stored", async (_case, message) => {
      await expect(
        importItems([question("a")], { message })
      ).rejects.toMatchObject(BAD_REQUEST);
      await expect(importItems([], { message })).rejects.toMatchObject(
        BAD_REQUEST
      );

      expect(await labels()).toEqual([]);
      expect(await savedMessage()).toBe("");
    });

    it("takes 5000 characters, once trimmed", async () => {
      await importItems([], { message: ` ${"a".repeat(5000)} ` });

      expect(await savedMessage()).toBe("a".repeat(5000));
    });

    it("is saved together with the items, or neither is", async () => {
      await importItems([question("a")], { message: "Before" });

      // Postgres cannot store a null character, so one of the two writes fails.
      await expect(
        importItems([question("b\0c")], { message: "After" })
      ).rejects.toThrow();
      await expect(
        importItems([question("d")], { message: "After\0wards" })
      ).rejects.toThrow();

      expect(await labels()).toEqual(["a"]);
      expect(await savedMessage()).toBe("Before");
    });

    it("is written once it has the event's lock", async () => {
      runAsLockIsTaken(
        client,
        eventId,
        "update event set form_message = 'Theirs' where id = $1",
        [eventId]
      );

      await importItems([], { message: "Ours" });

      expect(await savedMessage()).toBe("Ours");
    });
  });
});
