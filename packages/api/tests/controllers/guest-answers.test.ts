import type { Database } from "@bmc/db";
import { newId } from "@bmc/db/lib/id";
import { event } from "@bmc/db/schema/event";
import { guest } from "@bmc/db/schema/guest";
import type { AnswerValue, FormAnswer } from "@bmc/models/form-item";
import type { GuestStatus } from "@bmc/models/guest";
import type { PGlite } from "@electric-sql/pglite";
import { call } from "@orpc/server";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { appRouter } from "../../src/router";
import type { TestUser } from "../helpers/db";
import {
  contextFor,
  createTestDbWithClient,
  createUser,
  everythingIn,
  insertEvent,
  insertGuest,
  insertMember,
} from "../helpers/db";
import { runAsLockIsTaken } from "../helpers/event-lock";
import type { NewItem } from "../helpers/form";
import { addItem } from "../helpers/form";
import {
  DEADLINE_PASSED,
  emailsSent,
  lastEmailedToken,
  meetingsOf,
  requireVerifiedEmails,
  setChangeScope,
  setLateChanges,
  setUpBookableEvent,
  slot,
} from "../helpers/guest";

// Far enough ahead that the slots stay in the future.
const DAY = "2099-01-11";
const PATTERN = String.raw`^[A-Za-z]\d{7}[A-Za-z]$`;
const WRONG_FORMAT = {
  code: "BAD_REQUEST",
  message: expect.stringContaining('Check your answer to "Student number"'),
};
const REQUIRED_MISSING = {
  code: "BAD_REQUEST",
  message: expect.stringContaining("Answer the required questions"),
};

const ANSWERS_FIXED = {
  code: "FORBIDDEN",
  message: expect.stringContaining("guestBooking"),
};

describe("a guest's answers", () => {
  let client: PGlite;
  let db: Database;
  let alice: TestUser;
  let eventId: string;
  let slug: string;
  let techId: string;

  const add = async (item: NewItem = {}) =>
    await addItem(db, alice, eventId, item);

  const submit = async (
    answers?: FormAnswer[],
    { email = "gina@example.com", time = "01:00" } = {}
  ) =>
    await call(
      appRouter.guestBooking.submit,
      {
        slug,
        name: "Gina",
        email,
        teamIds: [techId],
        slotStarts: [slot(time, DAY)],
        answers,
      },
      { context: contextFor(db, null) }
    );

  const change = async (
    token: string,
    answers?: FormAnswer[],
    time = "02:00"
  ) =>
    await call(
      appRouter.guestBooking.changeSlots,
      { token, teamIds: [techId], slotStarts: [slot(time, DAY)], answers },
      { context: contextFor(db, null) }
    );

  const changeAnswers = async (token: string, answers: FormAnswer[]) =>
    await call(
      appRouter.guestBooking.changeAnswers,
      { token, answers },
      { context: contextFor(db, null) }
    );

  const getMine = async (token: string) =>
    await call(
      appRouter.guestBooking.getMine,
      { token },
      { context: contextFor(db, null) }
    );

  // What the guest behind the latest emailed link has answered, by question.
  const myAnswers = async (): Promise<Record<string, AnswerValue>> => {
    const { answers } = await getMine(await lastEmailedToken(db));

    if (!answers) {
      throw new Error("No answers were sent");
    }

    return Object.fromEntries(
      answers.map(({ itemId, value }) => [itemId, value])
    );
  };

  const invite = async (): Promise<string> => {
    await call(
      appRouter.guest.invite,
      { eventId, name: "Gina", email: "gina@example.com" },
      { context: contextFor(db, alice) }
    );

    return await lastEmailedToken(db);
  };

  // Booked, on an event whose guests can change their booking.
  const book = async (...request: Parameters<typeof submit>) => {
    await submit(...request);
    await requireVerifiedEmails(db);
  };

  const setStatus = async (status: GuestStatus) => {
    await db.update(guest).set({ status });
  };

  beforeEach(async () => {
    ({ client, db } = await createTestDbWithClient());
    ({ alice, eventId, slug, techId } = await setUpBookableEvent(
      db,
      { startsOn: DAY, endsOn: "2099-01-12" },
      DAY
    ));
  });

  describe("the form guests see", () => {
    const FIELDS = {
      kind: "single_choice",
      label: "Shirt size",
      description: "Unisex",
      options: ["Small", "Large"],
      pattern: "",
      patternMessage: "",
      allowOther: true,
      required: false,
    } as const;

    it("is sent with the public event and the guest's own, in order", async () => {
      const size = await add({ ...FIELDS, options: [...FIELDS.options] });
      const section = await add({
        kind: "section",
        label: "About you",
        afterId: null,
      });
      const number = await add({
        label: "Student number",
        pattern: PATTERN,
        patternMessage: "It is on your card",
      });
      await submit();

      const [found, mine] = await Promise.all([
        call(
          appRouter.event.getPublic,
          { slug },
          { context: contextFor(db, null) }
        ),
        getMine(await lastEmailedToken(db)),
      ]);

      const form = [
        {
          id: section.id,
          kind: "section",
          label: "About you",
          description: "",
          options: [],
          pattern: "",
          patternMessage: "",
          allowOther: false,
          required: false,
        },
        { id: size.id, ...FIELDS },
        {
          id: number.id,
          kind: "short_text",
          label: "Student number",
          description: "",
          options: [],
          pattern: PATTERN,
          patternMessage: "It is on your card",
          allowOther: false,
          required: false,
        },
      ];
      expect(found.form).toEqual(form);
      expect(mine.event?.form).toEqual(form);
    });

    it("is empty when the event asks nothing", async () => {
      await submit();

      const mine = await getMine(await lastEmailedToken(db));

      expect(mine.event?.form).toEqual([]);
      expect(mine.answers).toEqual([]);
    });
  });

  describe("submit", () => {
    it("stores an answer of every kind, text trimmed", async () => {
      const short = await add({ label: "Year" });
      const long = await add({ kind: "long_text", label: "Why" });
      const single = await add({
        kind: "single_choice",
        label: "Size",
        options: ["Small", "Large"],
      });
      const multi = await add({
        kind: "multi_choice",
        label: "Diet",
        options: ["Vegan", "Halal", "None"],
      });
      const vegan = await add({ kind: "yes_no", label: "Vegan" });

      await submit([
        { itemId: short.id, value: "  Two " },
        { itemId: long.id, value: " Because\nI can  " },
        { itemId: single.id, value: "Large" },
        { itemId: multi.id, value: ["Vegan", "None"] },
        { itemId: vegan.id, value: false },
      ]);

      expect(await myAnswers()).toEqual({
        [short.id]: "Two",
        [long.id]: "Because\nI can",
        [single.id]: "Large",
        [multi.id]: ["Vegan", "None"],
        [vegan.id]: false,
      });
    });

    it("needs no answers when nothing is required", async () => {
      await add();

      expect(await submit()).toMatchObject({ status: "drafted" });
      expect(await myAnswers()).toEqual({});
    });

    it("does not store blank or empty answers", async () => {
      const text = await add({ label: "Year" });
      const multi = await add({ kind: "multi_choice", options: ["Vegan"] });

      await submit([
        { itemId: text.id, value: "   " },
        { itemId: multi.id, value: [] },
      ]);

      expect(await myAnswers()).toEqual({});
      expect(await db.query.guestAnswer.findMany()).toEqual([]);
    });

    it.each<[string, NewItem, AnswerValue | undefined]>([
      ["no answer", {}, undefined],
      ["blank text", {}, "  "],
      ["blank long text", { kind: "long_text" }, "\n"],
      ["no options picked", { kind: "multi_choice", options: ["Vegan"] }, []],
      ["an unanswered yes/no", { kind: "yes_no" }, undefined],
    ])("refuses %s to a required question", async (_case, item, value) => {
      const { id } = await add({ ...item, required: true });
      const before = await everythingIn(client);

      await expect(
        submit(value === undefined ? [] : [{ itemId: id, value }])
      ).rejects.toMatchObject(REQUIRED_MISSING);
      expect(await everythingIn(client)).toEqual(before);
    });

    it("refuses leaving out answers altogether when one is required", async () => {
      await add({ required: true });

      await expect(submit()).rejects.toMatchObject(REQUIRED_MISSING);
    });

    it("takes no as the answer to a required yes/no question", async () => {
      const { id } = await add({ kind: "yes_no", required: true });

      await submit([{ itemId: id, value: false }]);

      expect(await myAnswers()).toEqual({ [id]: false });
    });

    it.each<[string, NewItem, AnswerValue]>([
      ["short text", {}, "a".repeat(500)],
      ["long text", { kind: "long_text" }, "a".repeat(5000)],
    ])("takes %s of the longest length", async (_case, item, value) => {
      const { id } = await add(item);

      await submit([{ itemId: id, value }]);

      expect(await myAnswers()).toEqual({ [id]: value });
    });

    it.each<[string, NewItem, AnswerValue]>([
      ["a boolean for short text", {}, true],
      ["a list for long text", { kind: "long_text" }, ["Two"]],
      ["short text over 500 characters", {}, "a".repeat(501)],
      [
        "long text over 5000 characters",
        { kind: "long_text" },
        "a".repeat(5001),
      ],
      [
        "a single choice that is not an option",
        { kind: "single_choice", options: ["Small"] },
        "Medium",
      ],
      [
        "a list for a single choice",
        { kind: "single_choice", options: ["Small"] },
        ["Small"],
      ],
      [
        "a multiple choice with one that is not an option",
        { kind: "multi_choice", options: ["Vegan", "Halal"] },
        ["Vegan", "Medium"],
      ],
      [
        "a multiple choice with an option twice",
        { kind: "multi_choice", options: ["Vegan", "Halal"] },
        ["Vegan", "Vegan"],
      ],
      [
        "text for a multiple choice",
        { kind: "multi_choice", options: ["Vegan"] },
        "Vegan",
      ],
      ["text for a yes/no question", { kind: "yes_no" }, "yes"],
    ])("refuses %s, naming the question", async (_case, item, value) => {
      const { id } = await add({ ...item, label: "The odd question" });
      const before = await everythingIn(client);

      await expect(submit([{ itemId: id, value }])).rejects.toMatchObject({
        code: "BAD_REQUEST",
        message: expect.stringContaining("The odd question"),
      });
      expect(await everythingIn(client)).toEqual(before);
    });

    it.each(["12345", "A01234567", "A0123456X!", "xA0123456X"])(
      "refuses an answer that does not fit its format (%s)",
      async (value) => {
        const { id } = await add({
          label: "Student number",
          pattern: PATTERN,
        });
        const before = await everythingIn(client);

        await expect(submit([{ itemId: id, value }])).rejects.toMatchObject(
          WRONG_FORMAT
        );
        expect(await everythingIn(client)).toEqual(before);
      }
    );

    it("trims an answer before checking its format", async () => {
      const { id } = await add({ pattern: PATTERN });

      await submit([{ itemId: id, value: "  A0123456X " }]);

      expect(await myAnswers()).toEqual({ [id]: "A0123456X" });
    });

    it("lets an optional answer with a format be blank", async () => {
      const { id } = await add({ pattern: PATTERN });

      await submit([{ itemId: id, value: "  " }]);

      expect(await myAnswers()).toEqual({});
    });

    it("asks for a required answer with a format", async () => {
      const { id } = await add({ pattern: PATTERN, required: true });

      await expect(submit([{ itemId: id, value: " " }])).rejects.toMatchObject(
        REQUIRED_MISSING
      );
    });

    it("ignores answers to sections and to items not on the form", async () => {
      const section = await add({ kind: "section", label: "About you" });
      const year = await add({ label: "Year" });
      const deleted = await add({ label: "Deleted" });
      await call(
        appRouter.form.remove,
        { eventId, itemId: deleted.id },
        { context: contextFor(db, alice) }
      );
      const other = await insertEvent(db);
      await insertMember(db, {
        eventId: other.id,
        user: alice,
        role: "organiser",
        status: "active",
      });
      const elsewhere = await addItem(db, alice, other.id);

      await submit([
        { itemId: section.id, value: "Hello" },
        { itemId: deleted.id, value: "Hello" },
        { itemId: elsewhere.id, value: "Hello" },
        { itemId: newId("itm"), value: true },
        { itemId: year.id, value: "Two" },
      ]);

      expect(await myAnswers()).toEqual({ [year.id]: "Two" });
      expect(await db.query.guestAnswer.findMany()).toHaveLength(1);
    });

    it("keeps no guest or answers when the times are taken", async () => {
      const { id } = await add();
      await submit([{ itemId: id, value: "First" }]);
      const before = await everythingIn(client);

      await expect(
        submit([{ itemId: id, value: "Second" }], { email: "hal@example.com" })
      ).rejects.toMatchObject({ code: "CONFLICT" });
      expect(await everythingIn(client)).toEqual(before);
    });

    it("checks against the form as it is once it has the event's lock", async () => {
      const { id } = await add({ required: false });
      runAsLockIsTaken(
        client,
        eventId,
        "update form_item set required = true where id = $1",
        [id]
      );

      await expect(submit([])).rejects.toMatchObject(REQUIRED_MISSING);
    });
  });

  describe("other answers", () => {
    const single: NewItem = {
      kind: "single_choice",
      label: "Size",
      options: ["Small", "Large"],
      allowOther: true,
    };
    const multi: NewItem = {
      kind: "multi_choice",
      label: "Diet",
      options: ["Vegan", "Halal"],
      allowOther: true,
    };
    const longest = "a".repeat(500);

    it.each<[string, NewItem, AnswerValue, AnswerValue]>([
      ["to a single choice", single, "  Medium ", "Medium"],
      ["of 500 characters", single, ` ${longest} `, longest],
      [
        "beside an option of a multiple choice",
        multi,
        ["Vegan", "  No nuts "],
        ["Vegan", "No nuts"],
      ],
    ])(
      "are stored as the guest's own text %s",
      async (_case, item, value, kept) => {
        const { id } = await add(item);

        await submit([{ itemId: id, value }]);

        expect(await myAnswers()).toEqual({ [id]: kept });
      }
    );

    it("cannot be blank when one is required", async () => {
      const { id } = await add({ ...single, required: true });

      await expect(submit([{ itemId: id, value: "  " }])).rejects.toMatchObject(
        REQUIRED_MISSING
      );
    });

    it.each<[string, NewItem, AnswerValue]>([
      ["over 500 characters", single, `${longest}a`],
      ["over 500 characters among several", multi, [`${longest}a`]],
      ["two to one question", multi, ["No nuts", "No eggs"]],
      ["the same as a picked option once trimmed", multi, ["Vegan", " Vegan "]],
    ])("are refused when they are %s", async (_case, item, value) => {
      const { id } = await add(item);
      // The same question takes a good one, so only this answer is at fault.
      const good = item.kind === "multi_choice" ? ["No nuts"] : "Medium";

      await expect(submit([{ itemId: id, value }])).rejects.toMatchObject({
        code: "BAD_REQUEST",
        message: expect.stringContaining("Check your answer to"),
      });
      await submit([{ itemId: id, value: good }]);

      expect(await myAnswers()).toEqual({ [id]: good });
    });
  });

  describe("changeSlots", () => {
    it("replaces the whole set of answers", async () => {
      const year = await add({ label: "Year" });
      const course = await add({ label: "Course" });
      const club = await add({ label: "Club" });
      await book([
        { itemId: year.id, value: "Two" },
        { itemId: course.id, value: "Law" },
      ]);

      await change(await lastEmailedToken(db), [
        { itemId: year.id, value: "Three" },
        { itemId: club.id, value: "Chess" },
      ]);

      expect(await myAnswers()).toEqual({
        [year.id]: "Three",
        [club.id]: "Chess",
      });
    });

    it("clears the answers given an empty set", async () => {
      const { id } = await add();
      await book([{ itemId: id, value: "Two" }]);

      await change(await lastEmailedToken(db), []);

      expect(await myAnswers()).toEqual({});
    });

    it("leaves another guest's answers alone", async () => {
      const { id } = await add();
      await submit([{ itemId: id, value: "Hal's" }], {
        email: "hal@example.com",
        time: "01:30",
      });
      const halsToken = await lastEmailedToken(db);
      await book([{ itemId: id, value: "Gina's" }]);

      await change(await lastEmailedToken(db), []);

      expect((await getMine(halsToken)).answers).toEqual([
        { itemId: id, value: "Hal's" },
      ]);
    });

    it.each(["submitted", "drafted", "unassigned"] as const)(
      "keeps a %s guest's answers when none are sent, whatever is required now",
      async (status) => {
        const { id } = await add();
        await book([{ itemId: id, value: "Two" }]);
        await add({ label: "Added later", required: true });
        await setStatus(status);

        const changed = await change(await lastEmailedToken(db));

        expect(changed.slotStarts).toEqual([slot("02:00", DAY)]);
        expect(await myAnswers()).toEqual({ [id]: "Two" });
      }
    );

    it("refuses a set without a required answer, changing nothing", async () => {
      const { id } = await add({ required: true });
      await book([{ itemId: id, value: "Two" }]);
      const token = await lastEmailedToken(db);
      const before = await everythingIn(client);

      await expect(change(token, [])).rejects.toMatchObject(REQUIRED_MISSING);
      expect(await everythingIn(client)).toEqual(before);
    });

    it("refuses a bad answer, changing nothing", async () => {
      const { id } = await add({ label: "Year" });
      await book([{ itemId: id, value: "Two" }]);
      const token = await lastEmailedToken(db);
      const before = await everythingIn(client);

      await expect(
        change(token, [{ itemId: id, value: true }])
      ).rejects.toMatchObject({
        code: "BAD_REQUEST",
        message: expect.stringContaining("Year"),
      });
      expect(await everythingIn(client)).toEqual(before);
    });

    it("refuses an answer that does not fit its format, changing nothing", async () => {
      const { id } = await add({ label: "Student number", pattern: PATTERN });
      await book([{ itemId: id, value: "A0123456X" }]);
      const token = await lastEmailedToken(db);
      const before = await everythingIn(client);

      await expect(
        change(token, [{ itemId: id, value: "12345" }])
      ).rejects.toMatchObject(WRONG_FORMAT);
      expect(await everythingIn(client)).toEqual(before);
    });

    it("keeps the old answers when the new times are not free", async () => {
      const { id } = await add();
      await book([{ itemId: id, value: "Two" }]);
      const token = await lastEmailedToken(db);
      const before = await everythingIn(client);

      await expect(
        change(token, [{ itemId: id, value: "Three" }], "05:00")
      ).rejects.toMatchObject({ code: "CONFLICT" });
      expect(await everythingIn(client)).toEqual(before);
    });

    it("refuses answers once the meeting has been sent", async () => {
      const { id } = await add();
      await book([{ itemId: id, value: "Two" }]);
      await setStatus("sent");

      await expect(
        change(await lastEmailedToken(db), [{ itemId: id, value: "Three" }])
      ).rejects.toMatchObject({ code: "CONFLICT" });
      expect(await myAnswers()).toEqual({ [id]: "Two" });
    });

    it("stores an invited guest's first answers", async () => {
      const { id } = await add({ required: true });
      const token = await invite();

      const booked = await change(token, [{ itemId: id, value: "Two" }]);

      expect(booked.status).toBe("drafted");
      expect(await myAnswers()).toEqual({ [id]: "Two" });
    });

    it("refuses an invited guest who sends no answers when one is required", async () => {
      await add({ required: true });
      const token = await invite();
      const before = await everythingIn(client);

      await expect(change(token)).rejects.toMatchObject(REQUIRED_MISSING);
      expect(await everythingIn(client)).toEqual(before);
    });

    it("lets an invited guest send no answers when none is required", async () => {
      await add();
      const token = await invite();

      expect((await change(token)).status).toBe("drafted");
    });

    it("checks against the form as it is once it has the event's lock", async () => {
      const { id } = await add();
      await book([{ itemId: id, value: "Two" }]);
      const token = await lastEmailedToken(db);
      runAsLockIsTaken(
        client,
        eventId,
        "update form_item set required = true where id = $1",
        [id]
      );

      await expect(change(token, [])).rejects.toMatchObject(REQUIRED_MISSING);
    });
  });

  describe("changeAnswers", () => {
    const PASSED = new Date("2020-01-08T10:00:00Z");

    it("replaces the whole set, leaving the rest of the booking and its draft meeting alone", async () => {
      const year = await add({ label: "Year" });
      const course = await add({ label: "Course" });
      const club = await add({ label: "Club" });
      await book([
        { itemId: year.id, value: "Two" },
        { itemId: course.id, value: "Law" },
      ]);
      const token = await lastEmailedToken(db);
      const around = async () => {
        const { answers: _answers, ...booking } = await getMine(token);

        return {
          booking,
          emails: await emailsSent(db),
          meetings: await meetingsOf(db, eventId),
        };
      };
      const before = await around();
      expect(before.meetings).toHaveLength(1);

      const changed = await changeAnswers(token, [
        { itemId: year.id, value: " Three " },
        { itemId: club.id, value: "Chess" },
      ]);

      expect(changed).toMatchObject({
        email: "gina@example.com",
        slotStarts: [slot("01:00", DAY)],
        status: "drafted",
        teamIds: [techId],
      });
      expect(await myAnswers()).toEqual({
        [year.id]: "Three",
        [club.id]: "Chess",
      });
      expect(await around()).toEqual(before);
    });

    it("refuses answers that do not fit the form, changing nothing", async () => {
      const { id } = await add({
        label: "Student number",
        pattern: PATTERN,
        required: true,
      });
      await book([{ itemId: id, value: "A0123456X" }]);
      const token = await lastEmailedToken(db);
      const before = await everythingIn(client);

      await expect(changeAnswers(token, [])).rejects.toMatchObject(
        REQUIRED_MISSING
      );
      await expect(
        changeAnswers(token, [{ itemId: id, value: "12345" }])
      ).rejects.toMatchObject(WRONG_FORMAT);
      expect(await everythingIn(client)).toEqual(before);
    });

    it.each<[string, () => Promise<unknown>, object]>([
      ["the meeting is sent", () => setStatus("sent"), { code: "CONFLICT" }],
      [
        "the booking is cancelled",
        () => setStatus("cancelled"),
        { code: "CONFLICT" },
      ],
      [
        "nothing can be changed",
        () => setChangeScope(db, "nothing"),
        { code: "FORBIDDEN" },
      ],
      [
        "only times can be changed",
        () => setChangeScope(db, "times_only"),
        ANSWERS_FIXED,
      ],
      [
        "the event is closed",
        () => db.update(event).set({ status: "closed" }),
        { code: "BAD_REQUEST" },
      ],
      [
        "the deadline has passed",
        () => db.update(event).set({ bulkDeadline: PASSED }),
        DEADLINE_PASSED,
      ],
    ])("is refused once %s", async (_case, happen, refusal) => {
      const { id } = await add();
      await book([{ itemId: id, value: "Two" }]);
      const token = await lastEmailedToken(db);
      await happen();

      await expect(
        changeAnswers(token, [{ itemId: id, value: "Three" }])
      ).rejects.toMatchObject(refusal);
      expect(await myAnswers()).toEqual({ [id]: "Two" });
    });

    it("is taken after the deadline when late changes are", async () => {
      const { id } = await add();
      await book([{ itemId: id, value: "Two" }]);
      await db.update(event).set({ bulkDeadline: PASSED });
      await setLateChanges(db, true);

      await changeAnswers(await lastEmailedToken(db), [
        { itemId: id, value: "Three" },
      ]);

      expect(await myAnswers()).toEqual({ [id]: "Three" });
    });

    it("is open to an unassigned guest, who stays unassigned", async () => {
      const { id } = await add();
      await book([{ itemId: id, value: "Two" }]);
      await setStatus("unassigned");

      const changed = await changeAnswers(await lastEmailedToken(db), [
        { itemId: id, value: "Three" },
      ]);

      expect(changed.status).toBe("unassigned");
      expect(await myAnswers()).toEqual({ [id]: "Three" });
    });

    it("is refused to an unassigned guest when nothing can be changed, though they choose times again", async () => {
      const { id } = await add();
      await book([{ itemId: id, value: "Two" }]);
      await setStatus("unassigned");
      await setChangeScope(db, "nothing");
      const token = await lastEmailedToken(db);
      const changed = [{ itemId: id, value: "Three" }];

      await expect(changeAnswers(token, changed)).rejects.toMatchObject(
        ANSWERS_FIXED
      );
      await expect(change(token, changed)).rejects.toMatchObject(ANSWERS_FIXED);
      expect(await change(token)).toMatchObject({
        slotStarts: [slot("02:00", DAY)],
        status: "drafted",
      });
      expect(await myAnswers()).toEqual({ [id]: "Two" });
    });
  });

  describe("changeSlots when guests can only change their times", () => {
    it.each(["submitted", "drafted", "unassigned"] as const)(
      "refuses changed answers from a guest who is %s, changing nothing",
      async (status) => {
        const { id } = await add();
        await book([{ itemId: id, value: "Two" }]);
        await setStatus(status);
        await setChangeScope(db, "times_only");
        const token = await lastEmailedToken(db);
        const before = await everythingIn(client);

        await expect(
          change(token, [{ itemId: id, value: "Three" }])
        ).rejects.toMatchObject(ANSWERS_FIXED);
        await expect(change(token, [])).rejects.toMatchObject(ANSWERS_FIXED);
        expect(await everythingIn(client)).toEqual(before);
      }
    );

    it("takes new times with the same answers, or none, whatever is required now", async () => {
      const year = await add({ label: "Year" });
      const diet = await add({
        kind: "multi_choice",
        options: ["Vegan", "Halal"],
      });
      const answers = [
        { itemId: year.id, value: "Two" },
        { itemId: diet.id, value: ["Vegan", "Halal"] },
      ];
      await book(answers);
      await add({ label: "Added later", required: true });
      await setChangeScope(db, "times_only");
      const token = await lastEmailedToken(db);

      const resent = await change(token, answers.toReversed(), "02:00");
      expect(resent.slotStarts).toEqual([slot("02:00", DAY)]);
      const unsent = await change(token, undefined, "02:30");
      expect(unsent.slotStarts).toEqual([slot("02:30", DAY)]);

      expect(await myAnswers()).toEqual({
        [year.id]: "Two",
        [diet.id]: ["Vegan", "Halal"],
      });
    });

    it("still takes an invited guest's first answers", async () => {
      const { id } = await add({ required: true });
      await setChangeScope(db, "times_only");

      const booked = await change(await invite(), [
        { itemId: id, value: "Two" },
      ]);

      expect(booked.status).toBe("drafted");
      expect(await myAnswers()).toEqual({ [id]: "Two" });
    });
  });

  describe("guest.answers", () => {
    const answersOf = async (guestId: string, member = alice) =>
      await call(
        appRouter.guest.answers,
        { eventId, guestId },
        { context: contextFor(db, member) }
      );

    const onlyGuestId = async (): Promise<string> =>
      (await db.query.guest.findFirst())?.id ?? "";

    it("lists every question in form order, without sections", async () => {
      const year = await add({ label: "Year" });
      await add({ kind: "section", label: "About you" });
      const vegan = await add({ kind: "yes_no", label: "Vegan" });
      const course = await add({ label: "Course", afterId: null });
      await submit([
        { itemId: vegan.id, value: false },
        { itemId: year.id, value: "Two" },
      ]);

      expect(await answersOf(await onlyGuestId())).toEqual([
        {
          itemId: course.id,
          kind: "short_text",
          label: "Course",
          value: null,
        },
        { itemId: year.id, kind: "short_text", label: "Year", value: "Two" },
        { itemId: vegan.id, kind: "yes_no", label: "Vegan", value: false },
      ]);
    });

    it("is open to hosts, and hidden from anyone not on the event", async () => {
      const [bob, carol] = [
        await createUser(db, "bob"),
        await createUser(db, "carol"),
      ];
      await insertMember(db, {
        eventId,
        user: bob,
        role: "host",
        status: "active",
      });
      await submit();
      const guestId = await onlyGuestId();

      expect(await answersOf(guestId, bob)).toEqual([]);
      await expect(answersOf(guestId, carol)).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
    });

    it("refuses a guest of another event", async () => {
      const other = await insertEvent(db);
      const stranger = await insertGuest(db, { eventId: other.id });

      await expect(answersOf(stranger.id)).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
      await expect(answersOf(newId("gst"))).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
    });
  });

  it("go when the guest or the event is deleted", async () => {
    const { id } = await add();
    await submit([{ itemId: id, value: "Two" }]);
    await submit([{ itemId: id, value: "One" }], {
      email: "hal@example.com",
      time: "01:30",
    });

    await db.delete(guest).where(eq(guest.email, "gina@example.com"));
    expect(await db.query.guestAnswer.findMany()).toMatchObject([
      { itemId: id, value: "One" },
    ]);

    await db.delete(event).where(eq(event.id, eventId));
    expect(await db.query.guestAnswer.findMany()).toEqual([]);
  });
});
