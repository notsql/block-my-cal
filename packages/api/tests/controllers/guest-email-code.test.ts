import type { Database } from "@bmc/db";
import type { NewEvent } from "@bmc/db/schema/event";
import { call } from "@orpc/server";
import { beforeEach, describe, expect, it } from "vitest";

import type { Context, RateLimiter } from "../../src/context";
import { appRouter } from "../../src/router";
import { contextFor, createTestDb, refusing } from "../helpers/db";
import {
  emailsSent,
  lastEmailedToken,
  setUpBookableEvent,
  slot,
} from "../helpers/guest";

// Far enough ahead that the slots stay in the future.
const DAY = "2099-01-11";
const TYPED_EMAIL = " Gina@Example.com ";

// Allows every call, recording the keys it was asked about.
const recording = (keys: string[]): RateLimiter => ({
  limit: ({ key }) => {
    keys.push(key);
    return Promise.resolve({ success: true });
  },
});

describe("guest booking with email verification", () => {
  let db: Database;
  let slug: string;
  let techId: string;

  const setUp = async (values: Partial<NewEvent> = {}) => {
    ({ slug, techId } = await setUpBookableEvent(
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

  beforeEach(async () => {
    db = await createTestDb();
  });

  it("takes a guest without a session from code to proof to booking", async () => {
    await setUp({ allowedEmails: ["@example.com"] });

    expect(await sendCode()).toBeUndefined();
    const verified = await verifyCode(await emailedCode());
    const booked = await submit(verified.proof);

    expect(verified).toEqual({ draft: null, proof: expect.any(String) });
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
    const code = await emailedCode();
    const wrong = code === "000000" ? "111111" : "000000";

    for (let attempt = 0; attempt < 5; attempt += 1) {
      // biome-ignore lint/performance/noAwaitInLoops: one guess after another.
      await expect(verifyCode(wrong)).rejects.toMatchObject({
        message: expect.stringContaining("That code is not right"),
      });
    }

    await expect(verifyCode(code)).rejects.toMatchObject({
      code: "BAD_REQUEST",
      message: expect.stringContaining("That code has expired"),
    });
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
