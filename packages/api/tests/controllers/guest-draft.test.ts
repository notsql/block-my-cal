import type { Database } from "@bmc/db";
import { newId } from "@bmc/db/lib/id";
import type { NewEvent } from "@bmc/db/schema/event";
import { event } from "@bmc/db/schema/event";
import { team } from "@bmc/db/schema/team";
import type { FormAnswer } from "@bmc/models/form-item";
import type { SavedGuestDraft } from "@bmc/models/guest";
import type { PGlite } from "@electric-sql/pglite";
import { call } from "@orpc/server";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import type { Context, RateLimiter } from "../../src/context";
import { appRouter } from "../../src/router";
import { countGuestsByStatus } from "../../src/services/guest.service";
import type { TestUser } from "../helpers/db";
import {
  contextFor,
  createTestDbWithClient,
  insertEvent,
  insertGuest,
  insertTeam,
  refusing,
} from "../helpers/db";
import { runBeforeGuestWrite } from "../helpers/event-lock";
import { addItem, getForm } from "../helpers/form";
import {
  DEADLINE_PASSED,
  emailsSent,
  setUpBookableEvent,
  slot,
  span,
} from "../helpers/guest";

// Far enough ahead that the slots stay in the future.
const DAY = "2099-01-11";
const GINA = "gina@example.com";
const HAL = "hal@example.com";
const PAST = new Date("2020-01-01T00:00:00Z");
const GUEST_ID = /^gst_/u;
const NO_CODES = {
  code: "BAD_REQUEST",
  message: expect.stringContaining(
    "This event does not ask for a verification code"
  ),
};
const NO_DRAFTS = {
  code: "FORBIDDEN",
  message: expect.stringContaining("This event does not save drafts"),
};
const UNVERIFIED = {
  code: "FORBIDDEN",
  message: expect.stringContaining("Verify your email first"),
};

// Allows every call, recording the keys it was asked about.
const recording = (keys: string[]): RateLimiter => ({
  limit: ({ key }) => {
    keys.push(key);
    return Promise.resolve({ success: true });
  },
});

describe("a guest's draft", () => {
  let client: PGlite;
  let db: Database;
  let alice: TestUser;
  let eventId: string;
  let slug: string;
  let techId: string;

  const publicContext = (overrides: Partial<Context> = {}) => ({
    context: contextFor(db, null, overrides),
  });

  const sendCode = async (email = GINA, to = slug) =>
    await call(
      appRouter.guestBooking.sendCode,
      { slug: to, email },
      publicContext()
    );

  // Enters a code just emailed, as a guest does on any device.
  const verify = async (email = GINA, to = slug) => {
    await sendCode(email, to);
    const code = (await emailsSent(db)).at(-1)?.subject.slice(0, 6) ?? "";

    return await call(
      appRouter.guestBooking.verifyCode,
      { slug: to, email, code },
      publicContext()
    );
  };

  const empty = () => ({
    slug,
    email: GINA,
    name: "",
    answers: [],
    teamIds: [],
    slotStarts: [],
  });

  const save = async (
    proof: string,
    change: object = {},
    overrides: Partial<Context> = {}
  ) =>
    await call(
      appRouter.guestBooking.saveDraft,
      { ...empty(), proof, ...change },
      publicContext(overrides)
    );

  const submit = async (
    change: {
      answers?: FormAnswer[];
      email?: string;
      proof?: string;
      slotStarts?: Date[];
    } = {}
  ) =>
    await call(
      appRouter.guestBooking.submit,
      {
        slug,
        name: "Gina",
        email: GINA,
        teamIds: [techId],
        slotStarts: [slot("01:00", DAY)],
        ...change,
      },
      publicContext()
    );

  const storedDrafts = async () =>
    (
      await client.query<{ email: string; id: string }>(
        "select id, email from guest where status::text = 'draft' order by email"
      )
    ).rows;

  const draftId = async () => {
    const [found] = await storedDrafts();

    if (!found) {
      throw new Error("No guest has the status draft");
    }

    return found.id;
  };

  const asAlice = () => ({ context: contextFor(db, alice) });

  const listGuests = async () =>
    await call(appRouter.guest.list, { eventId }, asAlice());

  const answersOf = async (guestId: string) =>
    (await call(appRouter.guest.answers, { eventId, guestId }, asAlice())).map(
      ({ value }) => value
    );

  const setEvent = async (values: Partial<NewEvent>) => {
    await db.update(event).set(values).where(eq(event.id, eventId));
  };

  beforeEach(async () => {
    ({ client, db } = await createTestDbWithClient());
    ({ alice, eventId, slug, techId } = await setUpBookableEvent(
      db,
      { startsOn: DAY, endsOn: "2099-01-12", verifyEmail: true },
      DAY
    ));
  });

  describe("asking for a code", () => {
    // Pages opened before the change still send `forDraft`.
    it.each([{}, { forDraft: true }])(
      "is refused by an event that does not verify emails, when sent with %o",
      async (extra) => {
        await setEvent({ verifyEmail: false });

        await expect(
          call(
            appRouter.guestBooking.sendCode,
            { slug, email: GINA, ...extra },
            publicContext()
          )
        ).rejects.toMatchObject(NO_CODES);
        expect(await emailsSent(db)).toEqual([]);
      }
    );

    it.each<[string, Partial<NewEvent>, object]>([
      [
        "is by invitation only",
        { access: "invite_only" },
        { code: "BAD_REQUEST" },
      ],
      ["is closed", { status: "closed" }, { code: "BAD_REQUEST" }],
      ["is past its deadline", { bulkDeadline: PAST }, DEADLINE_PASSED],
      [
        "does not allow the address",
        { allowedEmails: ["@u.nus.edu"] },
        { code: "FORBIDDEN" },
      ],
    ])("is refused by an event that %s", async (_case, values, refused) => {
      await setEvent(values);

      await expect(sendCode()).rejects.toMatchObject(refused);
      expect(await emailsSent(db)).toEqual([]);
    });
  });

  it("comes back with a new code, and saving again replaces it", async () => {
    const { id: itemId } = await addItem(db, alice, eventId);
    const first = {
      name: "Gina",
      answers: [{ itemId, value: "Two" }],
      teamIds: [techId],
      slotStarts: [slot("01:00", DAY)],
    };
    const { draft, proof } = await verify();
    expect(draft).toBeNull();

    expect(await save(proof, first)).toBeUndefined();
    const resumed = await verify();
    expect(resumed).toEqual({
      draft: { ...first, times: [span("01:00", "01:30", DAY)] },
      hasBooking: false,
      proof: expect.any(String),
    });

    const second = {
      name: "Gina Tan",
      answers: [],
      teamIds: [],
      slotStarts: [],
    };
    await save(resumed.proof, second);
    expect((await verify()).draft).toEqual({ ...second, times: [] });
    expect(await storedDrafts()).toEqual([
      { id: expect.stringMatching(GUEST_ID), email: GINA },
    ]);
  });

  it("can be empty, with required questions unanswered", async () => {
    await addItem(db, alice, eventId, { required: true });
    const { proof } = await verify();

    await save(proof);

    expect((await verify()).draft).toEqual({
      name: "",
      answers: [],
      teamIds: [],
      slotStarts: [],
      times: [],
    });
  });

  it("keeps unfinished answers just as they were given", async () => {
    const year = await addItem(db, alice, eventId, {
      kind: "single_choice",
      options: ["One", "Two"],
    });
    const tooLong = await addItem(db, alice, eventId);
    const answers = [
      { itemId: year.id, value: "Not an option" },
      { itemId: tooLong.id, value: ` ${"a".repeat(600)} ` },
    ];
    const { proof } = await verify();

    await save(proof, { answers });
    const { draft } = await verify();

    expect(draft?.answers).toHaveLength(answers.length);
    expect(draft?.answers).toEqual(expect.arrayContaining(answers));
    expect(await storedDrafts()).toHaveLength(1);
  });

  it("is given only to the address it belongs to, for that event", async () => {
    const other = await insertEvent(db, { status: "open", verifyEmail: true });
    const { proof } = await verify();
    await save(proof, { name: "Gina" });

    expect((await verify(HAL)).draft).toBeNull();
    expect((await verify(GINA, other.publicSlug)).draft).toBeNull();
  });

  it("comes back without teams and questions that have gone", async () => {
    const [kept, gone] = [
      await addItem(db, alice, eventId, { label: "Kept" }),
      await addItem(db, alice, eventId, { label: "Gone" }),
    ];
    const design = await insertTeam(db, eventId, "Design");
    const { proof } = await verify();
    await save(proof, {
      answers: [
        { itemId: kept.id, value: "Yes" },
        { itemId: gone.id, value: "No" },
      ],
      teamIds: [techId, design.id],
    });

    await call(
      appRouter.form.remove,
      { eventId, itemId: gone.id },
      { context: contextFor(db, alice) }
    );
    await db.delete(team).where(eq(team.id, design.id));

    expect((await verify()).draft).toMatchObject({
      answers: [{ itemId: kept.id, value: "Yes" }],
      teamIds: [techId],
    });
  });

  describe("saving", () => {
    it("is refused by an event that does not verify emails, whatever the proof", async () => {
      const { proof } = await verify();
      await setEvent({ verifyEmail: false });

      for (const given of [proof, "wrong"]) {
        // biome-ignore lint/performance/noAwaitInLoops: one proof after another.
        await expect(save(given)).rejects.toMatchObject(NO_DRAFTS);
      }
      expect(await storedDrafts()).toEqual([]);
    });

    it("works where only the allowed list asks for verification", async () => {
      await setEvent({ verifyEmail: false, allowedEmails: [GINA] });
      const { proof } = await verify();

      await save(proof, { name: "Gina" });

      expect((await verify()).draft).toMatchObject({ name: "Gina" });
    });

    it("needs a live proof for that address and event", async () => {
      const other = await insertEvent(db, {
        status: "open",
        verifyEmail: true,
      });
      const hals = await verify(HAL);
      const elsewhere = await verify(GINA, other.publicSlug);
      const expired = await verify();
      await client.query(
        "update guest_email_code set proof_expires_at = $1 where event_id = $2 and email = $3",
        [PAST.toISOString(), eventId, GINA]
      );

      for (const proof of [
        "wrong",
        hals.proof,
        elsewhere.proof,
        expired.proof,
      ]) {
        // biome-ignore lint/performance/noAwaitInLoops: one proof after another.
        await expect(save(proof)).rejects.toMatchObject(UNVERIFIED);
      }
      expect(await storedDrafts()).toEqual([]);
    });

    it("leaves the proof good for saving again and for booking", async () => {
      const { proof } = await verify();

      await save(proof);
      await save(proof, { name: "Gina" });

      expect(await submit({ proof })).toMatchObject({ status: "drafted" });
    });

    it.each<[string, Partial<NewEvent>, object]>([
      [
        "is now by invitation only",
        { access: "invite_only" },
        { code: "BAD_REQUEST" },
      ],
      ["has closed", { status: "closed" }, { code: "BAD_REQUEST" }],
      ["is past its deadline", { bulkDeadline: PAST }, DEADLINE_PASSED],
      [
        "no longer allows the address",
        { allowedEmails: ["@u.nus.edu"] },
        {
          code: "FORBIDDEN",
          message: expect.stringContaining("certain email addresses"),
        },
      ],
    ])("is refused by an event that %s", async (_case, values, refused) => {
      const { proof } = await verify();
      await setEvent(values);

      await expect(save(proof)).rejects.toMatchObject(refused);
      expect(await storedDrafts()).toEqual([]);
    });

    it("drops questions and teams that are not this event's", async () => {
      const other = await insertEvent(db);
      const otherTeam = await insertTeam(db, other.id, "Elsewhere");
      const otherItem = newId("itm");
      await client.query(
        "insert into form_item (id, event_id, kind, label, position) values ($1, $2, 'short_text', 'Elsewhere', 0)",
        [otherItem, other.id]
      );
      const { id: itemId } = await addItem(db, alice, eventId);
      const { proof } = await verify();

      await save(proof, {
        answers: [
          { itemId: newId("itm"), value: "Never existed" },
          { itemId: otherItem, value: "Another event's" },
          { itemId, value: "Kept" },
        ],
        teamIds: [newId("team"), otherTeam.id, techId],
      });

      expect((await verify()).draft).toMatchObject({
        answers: [{ itemId, value: "Kept" }],
        teamIds: [techId],
      });
      expect(await storedDrafts()).toHaveLength(1);
    });

    it("takes a question, team or time sent twice", async () => {
      const { id: itemId } = await addItem(db, alice, eventId);
      const answer = { itemId, value: "Two" };
      const { proof } = await verify();

      await save(proof, {
        answers: [answer, answer],
        teamIds: [techId, techId],
        slotStarts: [slot("01:00", DAY), slot("01:00", DAY)],
      });

      expect((await verify()).draft).toEqual({
        name: "",
        answers: [answer],
        teamIds: [techId],
        slotStarts: [slot("01:00", DAY)],
        times: [span("01:00", "01:30", DAY)],
      });
    });

    it.each([
      ["for the first time", false],
      ["over an earlier draft", true],
    ])(
      "never overwrites a guest invited while it is saved %s",
      async (_case, hasDraft) => {
        const { proof } = await verify();

        if (hasDraft) {
          await save(proof, { name: "Gina" });
          runBeforeGuestWrite(
            client,
            "update guest set status = 'invited' where event_id = $1 and email = $2",
            [eventId, GINA]
          );
        } else {
          runBeforeGuestWrite(
            client,
            "insert into guest (id, event_id, name, email, token_hash, status) values ($1, $2, 'Gina', $3, 'hash', 'invited')",
            [newId("gst"), eventId, GINA]
          );
        }

        await expect(
          save(proof, { name: "Overwritten" })
        ).rejects.toMatchObject({
          code: "CONFLICT",
          message: expect.stringContaining("This email has already booked"),
        });
      }
    );

    it("is refused to an address that has already booked", async () => {
      const { proof } = await verify();
      await insertGuest(db, { eventId, email: GINA });

      await expect(save(proof)).rejects.toMatchObject({
        code: "CONFLICT",
        message: expect.stringContaining("This email has already booked"),
      });
      expect(await storedDrafts()).toEqual([]);
    });

    it.each([
      ["a name over 200 characters", { name: "a".repeat(201) }],
      [
        "over 200 times",
        { slotStarts: Array.from({ length: 201 }, () => slot("01:00", DAY)) },
      ],
    ])("refuses %s", async (_case, change) => {
      const { proof } = await verify();

      await expect(save(proof, change)).rejects.toMatchObject({
        code: "BAD_REQUEST",
      });
    });

    it("sends no email, the first time or after", async () => {
      const { proof } = await verify();
      const before = await emailsSent(db);

      await save(proof);
      await save(proof, { name: "Gina" });

      expect(await storedDrafts()).toHaveLength(1);
      expect(await emailsSent(db)).toEqual(before);
    });

    it("is limited by IP and by email, apart from the other steps", async () => {
      const { proof } = await verify();
      const byIp: string[] = [];
      const byEmail: string[] = [];

      await save(
        proof,
        {},
        {
          submitLimits: { byIp: recording(byIp), byEmail: recording(byEmail) },
        }
      );

      const ip = "203.0.113.7";
      const address = `${slug}:${GINA}`;
      expect(byIp).toEqual([expect.stringContaining(ip)]);
      expect(byEmail).toEqual([expect.stringContaining(address)]);
      for (const prefix of ["", "code:", "verify:"]) {
        expect(byIp).not.toContain(`${prefix}${ip}`);
        expect(byEmail).not.toContain(`${prefix}${address}`);
      }
    });

    it.each(["byIp", "byEmail"] as const)(
      "stores nothing once refused %s",
      async (limit) => {
        const { proof } = await verify();
        const submitLimits = {
          byIp: recording([]),
          byEmail: recording([]),
          [limit]: refusing([]),
        };

        await expect(save(proof, {}, { submitLimits })).rejects.toMatchObject({
          code: "TOO_MANY_REQUESTS",
        });
        expect(await storedDrafts()).toEqual([]);
      }
    );
  });

  describe("once there is one", () => {
    let itemId: string;
    let designId: string;
    let proof: string;
    let saved: SavedGuestDraft;

    beforeEach(async () => {
      ({ id: itemId } = await addItem(db, alice, eventId));
      designId = (await insertTeam(db, eventId, "Design")).id;
      saved = {
        name: "Unfinished",
        answers: [{ itemId, value: "Unfinished" }],
        teamIds: [designId],
        slotStarts: [slot("01:30", DAY), slot("02:00", DAY)],
        times: [span("01:30", "02:30", DAY)],
      };
      ({ proof } = await verify());
      await save(proof, saved);
    });

    it("is left as it was by a save after verification is turned off", async () => {
      await setEvent({ verifyEmail: false });

      await expect(save(proof, { name: "Overwritten" })).rejects.toMatchObject(
        NO_DRAFTS
      );

      await setEvent({ verifyEmail: true });
      expect((await verify()).draft).toEqual(saved);
    });

    it("gives way to a booking without a proof after verification is turned off", async () => {
      await setEvent({ verifyEmail: false });

      expect(await submit()).toMatchObject({ status: "drafted" });

      expect(await listGuests()).toMatchObject([
        { name: "Gina", email: GINA, teamIds: [techId] },
      ]);
      expect(await storedDrafts()).toEqual([]);
    });

    it("gives way to its address's booking, which keeps nothing of it", async () => {
      const hals = await verify(HAL);
      await save(hals.proof, { email: HAL });
      expect(await storedDrafts()).toHaveLength(2);

      expect(await submit({ proof })).toMatchObject({ status: "drafted" });

      const guests = await listGuests();
      expect(guests).toMatchObject([
        {
          name: "Gina",
          email: GINA,
          teamIds: [techId],
          slotStarts: [slot("01:00", DAY)],
        },
      ]);
      expect(await answersOf(guests[0]?.id ?? "")).toEqual([null]);
      expect(await storedDrafts()).toMatchObject([{ email: HAL }]);
    });

    it("stays as it was when the booking fails", async () => {
      const id = await draftId();

      // 05:00Z is outside the only host's hours.
      await expect(
        submit({
          proof,
          answers: [{ itemId, value: "Final" }],
          slotStarts: [slot("05:00", DAY)],
        })
      ).rejects.toMatchObject({ code: "CONFLICT" });

      expect(await storedDrafts()).toEqual([{ id, email: GINA }]);
      expect((await verify()).draft).toEqual(saved);
    });

    it("gives way to an invitation, which shows nothing of it", async () => {
      const id = await draftId();

      const invited = await call(
        appRouter.guest.invite,
        { eventId, email: GINA },
        asAlice()
      );

      const blank = {
        name: "",
        email: GINA,
        status: "invited",
        submittedAt: null,
        teamIds: [],
        slotStarts: [],
      };
      expect(invited).toMatchObject(blank);
      expect(await listGuests()).toMatchObject([blank]);
      expect(await answersOf(invited.id)).toEqual([null]);
      expect(await storedDrafts()).not.toContainEqual({ id, email: GINA });
    });

    it("is not in the list of guests, nor in the counts of them", async () => {
      await draftId();

      expect(await listGuests()).toEqual([]);

      expect(await countGuestsByStatus(db, eventId)).toEqual({
        invited: 0,
        submitted: 0,
        drafted: 0,
        sent: 0,
        accepted: 0,
        unassigned: 0,
        cancelled: 0,
      });
    });

    it("is not found by its ID, to read its answers or to remove it", async () => {
      const guestId = await draftId();
      const notFound = { code: "NOT_FOUND" };

      await expect(answersOf(guestId)).rejects.toMatchObject(notFound);
      await expect(
        call(appRouter.guest.remove, { eventId, guestId }, asAlice())
      ).rejects.toMatchObject(notFound);
      expect(await storedDrafts()).toHaveLength(1);
    });

    it("does not count as an answer to a question", async () => {
      await draftId();

      expect(await getForm(db, alice, eventId)).toMatchObject([
        { id: itemId, answerCount: 0 },
      ]);
    });

    it("does not stop its team being deleted, and loses it", async () => {
      await draftId();

      await call(
        appRouter.team.delete,
        { eventId, teamId: designId },
        asAlice()
      );

      expect((await verify()).draft).toEqual({ ...saved, teamIds: [] });
    });

    it("is never scheduled, and holds no time", async () => {
      const id = await draftId();
      const hals = await verify(HAL);

      expect(
        await call(
          appRouter.meeting.scheduleGuests,
          { eventId, guestIds: [id] },
          asAlice()
        )
      ).toEqual({ scheduled: 0, unplaced: 0 });
      expect(await storedDrafts()).toEqual([{ id, email: GINA }]);
      expect(
        await submit({
          email: HAL,
          proof: hals.proof,
          slotStarts: [slot("01:30", DAY)],
        })
      ).toMatchObject({ status: "drafted" });
    });
  });
});
