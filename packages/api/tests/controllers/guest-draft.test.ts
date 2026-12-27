import type { Database } from "@bmc/db";
import type { NewEvent } from "@bmc/db/schema/event";
import { event } from "@bmc/db/schema/event";
import { team } from "@bmc/db/schema/team";
import type { PGlite } from "@electric-sql/pglite";
import { call } from "@orpc/server";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import type { Context, RateLimiter } from "../../src/context";
import { appRouter } from "../../src/router";
import type { TestUser } from "../helpers/db";
import {
  contextFor,
  createTestDbWithClient,
  insertEvent,
  insertGuest,
  insertTeam,
  refusing,
  WEB_URL,
} from "../helpers/db";
import { addItem } from "../helpers/form";
import {
  DEADLINE_PASSED,
  emailsSent,
  setUpBookableEvent,
  slot,
} from "../helpers/guest";

// Far enough ahead that the slots stay in the future.
const DAY = "2099-01-11";
const GINA = "gina@example.com";
const HAL = "hal@example.com";
const PAST = new Date("2020-01-01T00:00:00Z");
const DRAFT_ID = /^gdr_/u;
const MENTIONS_CODE = /\bcode\b/iu;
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
      { slug: to, email, forDraft: true },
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
    change: { email?: string; proof?: string; slotStarts?: Date[] } = {}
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
        "select id, email from guest_draft"
      )
    ).rows;

  const setEvent = async (values: Partial<NewEvent>) => {
    await db.update(event).set(values).where(eq(event.id, eventId));
  };

  beforeEach(async () => {
    ({ client, db } = await createTestDbWithClient());
    ({ alice, eventId, slug, techId } = await setUpBookableEvent(
      db,
      { startsOn: DAY, endsOn: "2099-01-12" },
      DAY
    ));
  });

  describe("asking for a code", () => {
    it("sends one for an event that does not verify emails", async () => {
      await sendCode();

      expect((await emailsSent(db)).map(({ to }) => to)).toEqual([GINA]);
    });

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
    expect(resumed.draft).toEqual(first);

    const second = {
      name: "Gina Tan",
      answers: [],
      teamIds: [],
      slotStarts: [],
    };
    await save(resumed.proof, second);
    expect((await verify()).draft).toEqual(second);
    expect(await storedDrafts()).toEqual([
      { id: expect.stringMatching(DRAFT_ID), email: GINA },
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
    });
  });

  it("is given only to the address it belongs to, for that event", async () => {
    const other = await insertEvent(db, { status: "open" });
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
    it("needs a live proof for that address and event, even when emails are not verified", async () => {
      const other = await insertEvent(db, { status: "open" });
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
      await setEvent({ verifyEmail: true });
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

    it("emails a link back to the booking page the first time only", async () => {
      const { proof } = await verify();
      const before = (await emailsSent(db)).length;

      await save(proof);
      await save(proof, { name: "Gina" });

      const sent = (await emailsSent(db)).slice(before);
      expect(sent.map(({ to }) => to)).toEqual([GINA]);
      expect(sent[0]?.text).toContain(`${WEB_URL}/book/${slug}`);
      expect(sent[0]?.text).toMatch(MENTIONS_CODE);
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

  it("goes when its address books, and stays when the booking fails", async () => {
    const hals = await verify(HAL);
    await save(hals.proof, { email: HAL });
    const ginas = await verify();
    await save(ginas.proof);

    // 05:00Z is outside the only host's hours.
    await expect(
      submit({ slotStarts: [slot("05:00", DAY)] })
    ).rejects.toMatchObject({ code: "CONFLICT" });
    expect(await storedDrafts()).toHaveLength(2);

    await submit();
    expect(await storedDrafts()).toMatchObject([{ email: HAL }]);
  });

  it("holds no time, and is not in the list of guests", async () => {
    const { proof } = await verify();
    await save(proof, {
      name: "Gina",
      teamIds: [techId],
      slotStarts: [slot("01:00", DAY)],
    });

    const guests = await call(
      appRouter.guest.list,
      { eventId },
      { context: contextFor(db, alice) }
    );

    expect(guests).toEqual([]);
    expect(await submit({ email: HAL })).toMatchObject({
      slotStarts: [slot("01:00", DAY)],
      status: "drafted",
    });
  });
});
