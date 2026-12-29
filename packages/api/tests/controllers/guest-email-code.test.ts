import type { Database } from "@bmc/db";
import type { NewEvent } from "@bmc/db/schema/event";
import type { VisibleGuestStatus } from "@bmc/models/guest";
import { call } from "@orpc/server";
import { sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import type { Context, RateLimiter } from "../../src/context";
import { appRouter } from "../../src/router";
import type { TestUser } from "../helpers/db";
import {
  contextFor,
  createTestDb,
  insertEvent,
  insertGuest,
  insertMeeting,
  refusing,
} from "../helpers/db";
import { addItem } from "../helpers/form";
import {
  DEADLINE_PASSED,
  emailsSent,
  lastEmailedToken,
  setLateChanges,
  setUpBookableEvent,
  slot,
} from "../helpers/guest";

// Far enough ahead that the slots stay in the future.
const DAY = "2099-01-11";
const TYPED_EMAIL = " Gina@Example.com ";
const GINA = "gina@example.com";
const HAL = "hal@example.com";
const WRONG_CODE = {
  code: "BAD_REQUEST",
  message: expect.stringContaining("That code is not right"),
};
const EXPIRED_CODE = {
  code: "BAD_REQUEST",
  message: expect.stringContaining("That code has expired; ask for a new one"),
};
const UNVERIFIED = {
  code: "FORBIDDEN",
  message: expect.stringContaining("Verify your email first"),
};
const INVALID_LINK = {
  code: "UNAUTHORIZED",
  message: expect.stringContaining("This link is not valid"),
};

// A well-formed code that is not this one.
const notThis = (code: string): string =>
  code === "000000" ? "111111" : "000000";

// Allows every call, recording the keys it was asked about.
const recording = (keys: string[]): RateLimiter => ({
  limit: ({ key }) => {
    keys.push(key);
    return Promise.resolve({ success: true });
  },
});

describe("guest booking with email verification", () => {
  let alice: TestUser;
  let db: Database;
  let eventId: string;
  let slug: string;
  let techId: string;

  const setUp = async (values: Partial<NewEvent> = {}) => {
    ({ alice, eventId, slug, techId } = await setUpBookableEvent(
      db,
      { startsOn: DAY, endsOn: "2099-01-12", verifyEmail: true, ...values },
      DAY
    ));
  };

  const sendCode = async (overrides: Partial<Context> = {}) =>
    await call(
      appRouter.guestBooking.sendCode,
      { slug, email: TYPED_EMAIL },
      { context: contextFor(db, null, overrides) }
    );

  const verifyCode = async (code: string, overrides: Partial<Context> = {}) =>
    await call(
      appRouter.guestBooking.verifyCode,
      { slug, email: TYPED_EMAIL, code },
      { context: contextFor(db, null, overrides) }
    );

  const submit = async (proof?: string, overrides: Partial<Context> = {}) =>
    await call(
      appRouter.guestBooking.submit,
      {
        slug,
        name: "Gina",
        email: TYPED_EMAIL,
        teamIds: [techId],
        slotStarts: [slot("01:00", DAY)],
        proof,
      },
      { context: contextFor(db, null, overrides) }
    );

  const emailedCode = async (): Promise<string> =>
    (await emailsSent(db)).at(-1)?.subject.slice(0, 6) ?? "";

  // Enters a wrong code for the one just emailed, as often as asked.
  const failCode = async (times: number) => {
    const wrong = notThis(await emailedCode());

    for (let attempt = 0; attempt < times; attempt += 1) {
      // biome-ignore lint/performance/noAwaitInLoops: one guess after another.
      await expect(verifyCode(wrong)).rejects.toMatchObject(WRONG_CODE);
    }
  };

  beforeEach(async () => {
    db = await createTestDb();
  });

  it("takes a guest without a session from code to proof to booking", async () => {
    await setUp({ allowedEmails: ["@example.com"] });

    expect(await sendCode()).toBeUndefined();
    const verified = await verifyCode(await emailedCode());
    const booked = await submit(verified.proof);

    expect(verified).toEqual({
      draft: null,
      hasBooking: false,
      proof: expect.any(String),
    });
    expect(booked).toMatchObject({
      email: "gina@example.com",
      status: "drafted",
    });
  });

  it("refuses a booking without a proof", async () => {
    await setUp();

    await expect(submit()).rejects.toMatchObject({
      code: "FORBIDDEN",
      message: expect.stringContaining("Verify your email first"),
    });
  });

  it("counts a wrong code even though the call fails", async () => {
    await setUp();
    await sendCode();

    await failCode(5);

    await expect(verifyCode(await emailedCode())).rejects.toMatchObject(
      EXPIRED_CODE
    );
  });

  it("never shows a guest the allowed list", async () => {
    await setUp({ allowedEmails: ["gina@example.com", "@hidden.example"] });
    await sendCode();
    const { proof } = await verifyCode(await emailedCode());
    const booked = await submit(proof);
    const context = { context: contextFor(db, null) };

    const found = await call(appRouter.event.getPublic, { slug }, context);
    const mine = await call(
      appRouter.guestBooking.getMine,
      { token: await lastEmailedToken(db) },
      context
    );

    expect(found.verifyEmail).toBe(true);
    expect(mine.event?.verifyEmail).toBe(true);
    for (const response of [found, mine, booked]) {
      expect(JSON.stringify(response)).not.toContain("hidden.example");
      expect(JSON.stringify(response)).not.toContain("allowedEmails");
    }
  });

  describe("coming back to a booking with a code", () => {
    const anyone = () => ({ context: contextFor(db, null) });

    const askForCode = async (email = GINA, to = slug) => {
      await call(
        appRouter.guestBooking.sendCode,
        { slug: to, email },
        anyone()
      );
    };

    const verify = async (email = GINA, to = slug) => {
      await askForCode(email, to);

      return await call(
        appRouter.guestBooking.verifyCode,
        { slug: to, email, code: await emailedCode() },
        anyone()
      );
    };

    const getMine = async (token: string) =>
      await call(appRouter.guestBooking.getMine, { token }, anyone());

    const changeTo = async (token: string, time: string) =>
      await call(
        appRouter.guestBooking.changeSlots,
        { token, teamIds: [techId], slotStarts: [slot(time, DAY)] },
        anyone()
      );

    const saveDraft = async (proof: string) =>
      await call(
        appRouter.guestBooking.saveDraft,
        {
          slug,
          email: GINA,
          proof,
          name: "Unfinished",
          answers: [],
          teamIds: [techId],
          slotStarts: [slot("01:00", DAY)],
        },
        anyone()
      );

    // Books as Gina, and gives the token of the link emailed to her.
    const book = async (): Promise<string> => {
      await submit((await verify()).proof);

      return await lastEmailedToken(db);
    };

    beforeEach(async () => {
      await setUp();
    });

    it.each<VisibleGuestStatus>(["invited", "submitted", "cancelled"])(
      "opens the booking of a guest who is %s, once the code is right",
      async (status) => {
        await insertGuest(db, { eventId, email: GINA, status });
        await askForCode();
        const code = await emailedCode();

        await failCode(1);
        const verified = await verifyCode(code);

        expect(verified).toEqual({
          draft: null,
          hasBooking: true,
          proof: expect.any(String),
        });
        expect(await getMine(verified.proof)).toMatchObject({
          email: GINA,
          status,
        });
      }
    );

    it("leaves the emailed link working, and emails nothing but the code", async () => {
      const link = await book();
      const before = (await emailsSent(db)).length;

      const { proof } = await verify();
      const opened = await getMine(proof);

      expect(opened).toEqual(await getMine(link));
      expect((await emailsSent(db)).slice(before)).toEqual([
        expect.objectContaining({
          subject: expect.stringContaining("verification code"),
        }),
      ]);
    });

    it("emails a new permanent link after a change, never the proof", async () => {
      const oldLink = await book();
      await changeTo(oldLink, "01:30");
      expect(await lastEmailedToken(db)).toBe(oldLink);
      const { proof } = await verify();

      await changeTo(proof, "02:00");

      const newLink = await lastEmailedToken(db);
      expect((await emailsSent(db)).at(-1)?.subject).toContain(
        "Your choices for"
      );
      expect(JSON.stringify(await emailsSent(db))).not.toContain(proof);
      expect(newLink).not.toBe(oldLink);
      await expect(getMine(oldLink)).rejects.toMatchObject(INVALID_LINK);
      for (const token of [newLink, proof]) {
        // biome-ignore lint/performance/noAwaitInLoops: one link after another.
        expect(await getMine(token)).toMatchObject({
          slotStarts: [slot("02:00", DAY)],
        });
      }

      // The new link outlives the proof, which the next one replaces.
      await verify();
      await expect(getMine(proof)).rejects.toMatchObject(INVALID_LINK);
      expect(await getMine(newLink)).toMatchObject({ email: GINA });
    });

    it("lets the guest change their answers, emailing nothing and keeping their link", async () => {
      const { id } = await addItem(db, alice, eventId, { label: "Year" });
      const link = await book();
      const { proof } = await verify();
      const before = await emailsSent(db);

      await call(
        appRouter.guestBooking.changeAnswers,
        { token: proof, answers: [{ itemId: id, value: "Two" }] },
        anyone()
      );

      expect(await emailsSent(db)).toEqual(before);
      expect((await getMine(link)).answers).toEqual([
        { itemId: id, value: "Two" },
      ]);
    });

    it("lets the guest accept their meeting, then cancel", async () => {
      const { id } = await insertGuest(db, {
        eventId,
        email: GINA,
        status: "sent",
      });
      await insertMeeting(db, {
        eventId,
        startsAt: `${DAY}T01:00:00Z`,
        endsAt: `${DAY}T01:30:00Z`,
        status: "sent",
        teamIds: [techId],
        guestIds: [id],
      });
      const { proof } = await verify();

      expect(
        await call(appRouter.guestBooking.accept, { token: proof }, anyone())
      ).toMatchObject({ status: "accepted" });
      expect(
        await call(appRouter.guestBooking.cancel, { token: proof }, anyone())
      ).toMatchObject({ status: "cancelled" });
    });

    it.each(["list", "listOpen"] as const)(
      "shows the times after the deadline as the guest's own link does, in %s",
      async (procedure) => {
        const other = await insertEvent(db, {
          status: "open",
          verifyEmail: true,
        });
        const link = await book();
        const { proof } = await verify();
        const elsewhere = await verify(GINA, other.publicSlug);
        const hals = await verify(HAL);
        await db.execute(sql`update event set bulk_deadline = '2020-01-01'`);
        await setLateChanges(db, true);
        const times = async (token: string) =>
          await call(
            appRouter.guestSlot[procedure],
            { slug, teamIds: [techId], token },
            anyone()
          );

        expect(await times(proof)).toEqual(await times(link));
        for (const foreign of [elsewhere.proof, hals.proof]) {
          // biome-ignore lint/performance/noAwaitInLoops: one proof after another.
          await expect(times(foreign)).rejects.toMatchObject(DEADLINE_PASSED);
        }
      }
    );

    it("keeps a live proof reading and changing the booking while a new code is asked for and guessed at", async () => {
      await insertGuest(db, { eventId, email: GINA });
      const { proof } = await verify();

      await askForCode();
      expect(await getMine(proof)).toMatchObject({ email: GINA });

      await failCode(1);
      expect(await getMine(proof)).toMatchObject({ email: GINA });

      await failCode(4);
      await expect(verifyCode(await emailedCode())).rejects.toMatchObject(
        EXPIRED_CODE
      );
      expect(await changeTo(proof, "02:00")).toMatchObject({
        slotStarts: [slot("02:00", DAY)],
      });
    });

    it("keeps a live proof saving a draft and booking while a new code is asked for and guessed at", async () => {
      const { proof } = await verify();
      await askForCode();
      await failCode(5);

      await saveDraft(proof);

      expect(await submit(proof)).toMatchObject({
        email: GINA,
        status: "drafted",
      });
    });

    it("replaces the live proof once the new code is entered, and not before", async () => {
      await insertGuest(db, { eventId, email: GINA });
      const first = await verify();
      await askForCode();
      expect(await getMine(first.proof)).toMatchObject({ email: GINA });

      const second = await verifyCode(await emailedCode());

      expect(second.proof).not.toBe(first.proof);
      expect(await getMine(second.proof)).toMatchObject({ email: GINA });
      await expect(getMine(first.proof)).rejects.toMatchObject(INVALID_LINK);
      await expect(changeTo(first.proof, "02:00")).rejects.toMatchObject(
        INVALID_LINK
      );
      await expect(saveDraft(first.proof)).rejects.toMatchObject(UNVERIFIED);
      await expect(submit(first.proof)).rejects.toMatchObject(UNVERIFIED);
    });

    it("takes each code once, and leaves the proof it gave working", async () => {
      await insertGuest(db, { eventId, email: GINA });
      const first = await verify();
      await askForCode();
      expect(await getMine(first.proof)).toMatchObject({ email: GINA });
      const code = await emailedCode();
      const { proof } = await verifyCode(code);

      await expect(verifyCode(code)).rejects.toMatchObject(EXPIRED_CODE);

      expect(await getMine(proof)).toMatchObject({ email: GINA });
    });

    it("gives each new code five tries of its own while a proof is live", async () => {
      await insertGuest(db, { eventId, email: GINA });
      const { proof } = await verify();
      await askForCode();
      await failCode(5);

      await askForCode();
      await failCode(4);
      expect(await getMine(proof)).toMatchObject({ email: GINA });

      const renewed = await verifyCode(await emailedCode());
      expect(await getMine(renewed.proof)).toMatchObject({ email: GINA });
    });

    it("opens nothing with a proof that has expired, even after a new code is asked for", async () => {
      await insertGuest(db, { eventId, email: GINA });
      const { proof } = await verify();
      await askForCode();
      expect(await getMine(proof)).toMatchObject({ email: GINA });
      await db.execute(
        sql`update guest_email_code set proof_expires_at = now() - interval '1 minute'`
      );
      await expect(getMine(proof)).rejects.toMatchObject(INVALID_LINK);

      await askForCode();
      await failCode(1);

      await expect(getMine(proof)).rejects.toMatchObject(INVALID_LINK);
      await expect(changeTo(proof, "02:00")).rejects.toMatchObject(
        INVALID_LINK
      );
      await expect(submit(proof)).rejects.toMatchObject(UNVERIFIED);
    });

    it("opens only the booking of its own address and event", async () => {
      const other = await insertEvent(db, {
        status: "open",
        verifyEmail: true,
      });
      await insertGuest(db, { eventId, email: GINA, name: "Gina here" });
      const hals = await verify(HAL);
      const elsewhere = await verify(GINA, other.publicSlug);

      for (const { hasBooking, proof } of [hals, elsewhere]) {
        expect(hasBooking).toBe(false);
        // biome-ignore lint/performance/noAwaitInLoops: one proof after another.
        await expect(getMine(proof)).rejects.toMatchObject(INVALID_LINK);
      }

      await insertGuest(db, {
        eventId: other.id,
        email: GINA,
        name: "Gina elsewhere",
      });
      expect(await getMine(elsewhere.proof)).toMatchObject({
        name: "Gina elsewhere",
      });
      expect(await getMine((await verify()).proof)).toMatchObject({
        name: "Gina here",
      });
    });

    it("never opens a draft, only the guest who takes its place", async () => {
      const { proof } = await verify();
      await saveDraft(proof);

      await expect(getMine(proof)).rejects.toMatchObject(INVALID_LINK);
      await expect(changeTo(proof, "01:00")).rejects.toMatchObject(
        INVALID_LINK
      );

      await call(
        appRouter.guest.invite,
        { eventId, email: GINA },
        { context: contextFor(db, alice) }
      );
      expect(await getMine(proof)).toMatchObject({
        name: "",
        status: "invited",
      });
    });
  });

  describe("rate limits", () => {
    beforeEach(async () => {
      await setUp();
    });

    it("gives codes, checks and bookings keys of their own", async () => {
      const byIp: string[] = [];
      const byEmail: string[] = [];
      const overrides = {
        submitLimits: { byIp: recording(byIp), byEmail: recording(byEmail) },
      };

      await sendCode(overrides);
      const { proof } = await verifyCode(await emailedCode(), overrides);
      await submit(proof, overrides);

      expect(byIp).toEqual([
        "code:203.0.113.7",
        "verify:203.0.113.7",
        "203.0.113.7",
      ]);
      expect(byEmail).toEqual([
        `code:${slug}:gina@example.com`,
        `verify:${slug}:gina@example.com`,
        `${slug}:gina@example.com`,
      ]);
    });

    it.each(["byIp", "byEmail"] as const)(
      "sends no code once refused %s",
      async (limit) => {
        const submitLimits = {
          byIp: recording([]),
          byEmail: recording([]),
          [limit]: refusing([]),
        };

        await expect(sendCode({ submitLimits })).rejects.toMatchObject({
          code: "TOO_MANY_REQUESTS",
        });
        expect(await emailsSent(db)).toEqual([]);
      }
    );

    it.each(["byIp", "byEmail"] as const)(
      "checks no code once refused %s",
      async (limit) => {
        await sendCode();
        const submitLimits = {
          byIp: recording([]),
          byEmail: recording([]),
          [limit]: refusing([]),
        };

        await expect(
          verifyCode(await emailedCode(), { submitLimits })
        ).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
      }
    );
  });
});
