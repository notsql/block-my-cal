import type { Database } from "@bmc/db";
import type { NewEvent } from "@bmc/db/schema/event";
import { event } from "@bmc/db/schema/event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { EmailSender } from "../../src/emails/email";
import { runEmailJobs } from "../../src/services/email-job.service";
import { inviteGuest } from "../../src/services/guest.service";
import {
  changeChoices,
  submitBooking,
} from "../../src/services/guest-booking.service";
import {
  sendEmailCode,
  verifyEmailCode,
} from "../../src/services/guest-email-code.service";
import {
  createTestDb,
  insertEvent,
  insertGuest,
  insertMember,
  WEB_URL,
} from "../helpers/db";
import type { BookableEvent } from "../helpers/guest";
import {
  DEADLINE_PASSED,
  emailsSent,
  lastEmailedToken,
  NOW,
  setLateChanges,
  setUpBookableEvent,
  slot,
} from "../helpers/guest";

const GINA = "gina@example.com";
const HAL = "hal@example.com";
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const SUBJECT = /^(?<code>\d{6}) is your notcal verification code$/u;

const NOT_ALLOWED = {
  code: "FORBIDDEN",
  message: expect.stringContaining(
    "This event only takes bookings from certain email addresses"
  ),
};
const WRONG_CODE = {
  code: "BAD_REQUEST",
  message: expect.stringContaining("That code is not right"),
};
const EXPIRED_CODE = {
  code: "BAD_REQUEST",
  message: expect.stringContaining("That code has expired"),
};
const UNVERIFIED = {
  code: "FORBIDDEN",
  message: expect.stringContaining("Verify your email first"),
};

const later = (ms: number): Date => new Date(NOW.getTime() + ms);

// A well-formed code that is not this one.
const notThis = (code: string): string =>
  code === "000000" ? "111111" : "000000";

describe("guest email codes", () => {
  let db: Database;
  let booked: BookableEvent;
  let slug: string;

  const setUp = async (values: Partial<NewEvent> = {}) => {
    booked = await setUpBookableEvent(db, { verifyEmail: true, ...values });
    ({ slug } = booked);
  };

  // Another verifying event, with the same organiser.
  const insertOtherEvent = async () => {
    const other = await insertEvent(db, { status: "open", verifyEmail: true });
    await insertMember(db, {
      eventId: other.id,
      user: booked.alice,
      role: "organiser",
      status: "active",
    });

    return other;
  };

  const send = async (email = GINA, now = NOW) =>
    await sendEmailCode(db, { slug, email, now });

  const lastCode = async (): Promise<string> => {
    const subject = (await emailsSent(db)).at(-1)?.subject ?? "";
    const code = subject.match(SUBJECT)?.groups?.code;

    if (code === undefined) {
      throw new Error(`The last email was "${subject}", not a code`);
    }

    return code;
  };

  const sendAndRead = async (email = GINA, now = NOW): Promise<string> => {
    await send(email, now);

    return await lastCode();
  };

  const verify = async (code: string, email = GINA, now = NOW) =>
    await verifyEmailCode(db, { slug, email, code, now });

  const proofFor = async (email = GINA, now = NOW): Promise<string> =>
    (await verify(await sendAndRead(email, now), email, now)).proof;

  const submit = async (
    request: {
      email?: string;
      now?: Date;
      proof?: string;
      slotStarts?: Date[];
    } = {}
  ) =>
    await submitBooking(db, {
      slug,
      name: "Gina",
      email: GINA,
      teamIds: [booked.techId],
      slotStarts: [slot("02:00")],
      now: NOW,
      webUrl: WEB_URL,
      ...request,
    });

  const storedEmails = async () =>
    (await db.query.guestEmailCode.findMany()).map(({ email }) => email).sort();

  const failWith = async (code: string, times: number, email = GINA) => {
    for (let attempt = 0; attempt < times; attempt += 1) {
      // biome-ignore lint/performance/noAwaitInLoops: one guess after another.
      await expect(verify(code, email)).rejects.toMatchObject(WRONG_CODE);
    }
  };

  beforeEach(async () => {
    db = await createTestDb();
  });

  describe("sendEmailCode", () => {
    it("emails a six-digit code that names the event", async () => {
      await setUp({ name: "Committee interviews" });

      await send();

      const sent = await emailsSent(db);
      expect(sent).toHaveLength(1);
      expect(sent[0]).toMatchObject({
        to: GINA,
        subject: expect.stringMatching(SUBJECT),
      });
      expect(sent[0]?.text).toContain(await lastCode());
      expect(sent[0]?.text).toContain("Committee interviews");
    });

    it("queues an email the job runner delivers", async () => {
      await setUp();
      await send();
      const code = await lastCode();
      const deliver = vi.fn<EmailSender>(() => Promise.resolve());

      await runEmailJobs(db, deliver);

      expect(deliver).toHaveBeenCalledOnce();
      expect(deliver.mock.calls[0]?.[0]).toMatchObject({
        to: GINA,
        subject: `${code} is your notcal verification code`,
      });
    });

    it("keeps neither the code nor the proof readable", async () => {
      await setUp();
      const code = await sendAndRead();
      const stored = await db.query.guestEmailCode.findMany();

      const { proof } = await verify(code);
      const verified = await db.query.guestEmailCode.findMany();

      expect(stored).toMatchObject([{ email: GINA }]);
      expect(Object.values(stored[0] ?? {})).not.toContain(code);
      expect(proof).not.toBe("");
      expect(JSON.stringify(verified)).not.toContain(proof);
    });

    it("refuses an unknown event", async () => {
      await expect(
        sendEmailCode(db, { slug: "nosuchslug", email: GINA, now: NOW })
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });

    it.each<[string, Partial<NewEvent>]>([
      ["is by invitation only", { access: "invite_only" }],
      ["is closed", { status: "closed" }],
      ["needs no verification", { verifyEmail: false }],
    ])("refuses an event that %s", async (_case, values) => {
      await setUp(values);

      await expect(send()).rejects.toMatchObject({ code: "BAD_REQUEST" });
      expect(await emailsSent(db)).toEqual([]);
      expect(await storedEmails()).toEqual([]);
    });

    describe.each(["immediate", "bulk"] as const)(
      "around the deadline in %s mode",
      (mode) => {
        it("sends until the deadline is reached, then refuses", async () => {
          await setUp({ mode, bulkDeadline: later(MINUTE) });

          await send(GINA, later(MINUTE - 1));
          expect(await storedEmails()).toEqual([GINA]);

          await expect(send(HAL, later(MINUTE))).rejects.toMatchObject(
            DEADLINE_PASSED
          );
          expect(await emailsSent(db)).toHaveLength(1);
          expect(await storedEmails()).toEqual([GINA]);
        });

        it("refuses after it even when guests can still change their times", async () => {
          await setUp({ mode, bulkDeadline: NOW });
          await insertGuest(db, { eventId: booked.eventId, email: GINA });
          await setLateChanges(db, true);

          for (const email of [GINA, HAL]) {
            // biome-ignore lint/performance/noAwaitInLoops: one address after another.
            await expect(send(email)).rejects.toMatchObject(DEADLINE_PASSED);
          }
          expect(await emailsSent(db)).toEqual([]);
          expect(await storedEmails()).toEqual([]);
        });
      }
    );

    it("sends when only the allowed list asks for verification", async () => {
      await setUp({ verifyEmail: false, allowedEmails: [GINA] });

      await send();

      expect(await emailsSent(db)).toHaveLength(1);
    });

    it("sends to an address that has already booked, giving nothing away", async () => {
      await setUp();
      await insertGuest(db, { eventId: booked.eventId, email: GINA });

      await send();

      expect(await emailsSent(db)).toHaveLength(1);
    });

    it.each([GINA, "anyone@u.nus.edu"])("allows %s", async (email) => {
      await setUp({ allowedEmails: ["@u.nus.edu", GINA] });

      await send(email);

      expect((await emailsSent(db)).map(({ to }) => to)).toEqual([email]);
    });

    it.each([
      HAL,
      "gina@example.com.au",
      "hal@nus.edu",
      "hal@mail.u.nus.edu",
      "hal@evilu.nus.edu",
    ])("refuses %s, which is not on the list", async (email) => {
      await setUp({ allowedEmails: ["@u.nus.edu", GINA] });

      await expect(send(email)).rejects.toMatchObject(NOT_ALLOWED);
      expect(await emailsSent(db)).toEqual([]);
    });

    it("deletes the event's rows once their code and proof have both expired", async () => {
      await setUp();
      await send("unverified@example.com");
      await proofFor("verified@example.com");

      await send(GINA, later(11 * MINUTE));
      expect(await storedEmails()).toEqual([GINA, "verified@example.com"]);

      await send(HAL, later(25 * HOUR));
      expect(await storedEmails()).toEqual([HAL]);
    });

    it("leaves another event's expired rows alone", async () => {
      await setUp();
      const other = await insertOtherEvent();
      await send();

      await sendEmailCode(db, {
        slug: other.publicSlug,
        email: HAL,
        now: later(HOUR),
      });

      expect(await storedEmails()).toEqual([GINA, HAL]);
    });
  });

  describe("verifyEmailCode", () => {
    beforeEach(async () => {
      await setUp();
    });

    it("gives a proof for the right code until it is 10 minutes old", async () => {
      const code = await sendAndRead();

      const { proof } = await verify(code, GINA, later(9 * MINUTE));

      expect(proof).toEqual(expect.any(String));
      expect(proof).not.toBe("");
    });

    it("refuses the right code after 10 minutes", async () => {
      const code = await sendAndRead();

      await expect(
        verify(code, GINA, later(11 * MINUTE))
      ).rejects.toMatchObject(EXPIRED_CODE);
    });

    it("refuses an address no code was sent to", async () => {
      const code = await sendAndRead();

      await expect(verify(code, HAL)).rejects.toMatchObject(EXPIRED_CODE);
    });

    it("refuses a code that was already used", async () => {
      const code = await sendAndRead();
      await verify(code);

      await expect(verify(code)).rejects.toMatchObject(EXPIRED_CODE);
    });

    it("takes the right code after four wrong ones", async () => {
      const code = await sendAndRead();
      await failWith(notThis(code), 4);

      expect((await verify(code)).proof).not.toBe("");
    });

    it("refuses even the right code after five wrong ones", async () => {
      const code = await sendAndRead();
      await failWith(notThis(code), 5);

      await expect(verify(code)).rejects.toMatchObject(EXPIRED_CODE);
      await expect(verify(notThis(code))).rejects.toMatchObject(EXPIRED_CODE);
    });

    it("counts each address's wrong codes apart", async () => {
      const ginas = await sendAndRead(GINA);
      const hals = await sendAndRead(HAL);
      await failWith(notThis(hals), 5, HAL);

      expect((await verify(ginas)).proof).not.toBe("");
    });

    it("allows no more than five guesses sent together", async () => {
      const wrong = notThis(await sendAndRead());

      const guesses = await Promise.allSettled(
        Array.from({ length: 12 }, () => verify(wrong))
      );

      const messages = guesses.map((guess) =>
        guess.status === "rejected" ? String(guess.reason) : "accepted"
      );
      expect(
        messages.filter((message) => message.includes("That code is not right"))
      ).toHaveLength(5);
      expect(
        messages.filter((message) => message.includes("That code has expired"))
      ).toHaveLength(7);
    });

    it("starts again with a new code, which replaces the old one", async () => {
      const first = await sendAndRead();
      await failWith(notThis(first), 5);

      const second = await sendAndRead();
      await failWith(notThis(second), 4);

      expect((await verify(second)).proof).not.toBe("");
      expect(await storedEmails()).toEqual([GINA]);
    });

    it("says an address has already booked only once the code is right", async () => {
      await insertGuest(db, { eventId: booked.eventId, email: GINA });
      const code = await sendAndRead();

      await expect(verify(notThis(code))).rejects.toMatchObject(WRONG_CODE);
      await expect(verify(code)).rejects.toMatchObject({
        code: "CONFLICT",
        message: expect.stringContaining(
          "This email has already booked; use the link we sent to it"
        ),
      });
    });
  });

  describe("submitBooking", () => {
    it("books with the proof, then forgets the code", async () => {
      await setUp();
      const proof = await proofFor();

      const booking = await submit({ proof });

      expect(booking).toMatchObject({ email: GINA, status: "drafted" });
      expect(await storedEmails()).toEqual([]);
    });

    it("refuses a booking without a proof, or with a wrong one", async () => {
      await setUp();
      await proofFor();

      await expect(submit()).rejects.toMatchObject(UNVERIFIED);
      await expect(submit({ proof: "wrong" })).rejects.toMatchObject(
        UNVERIFIED
      );
      expect(await db.query.guest.findMany()).toEqual([]);
    });

    it("refuses the code itself as a proof", async () => {
      await setUp();
      const code = await sendAndRead();

      await expect(submit({ proof: code })).rejects.toMatchObject(UNVERIFIED);
    });

    it("refuses a proof given to another email", async () => {
      await setUp();
      const proof = await proofFor(HAL);

      await expect(submit({ proof })).rejects.toMatchObject(UNVERIFIED);
    });

    it("refuses a proof given for another event", async () => {
      await setUp();
      const other = await insertOtherEvent();
      await sendEmailCode(db, {
        slug: other.publicSlug,
        email: GINA,
        now: NOW,
      });
      const { proof } = await verifyEmailCode(db, {
        slug: other.publicSlug,
        email: GINA,
        code: await lastCode(),
        now: NOW,
      });

      await expect(submit({ proof })).rejects.toMatchObject(UNVERIFIED);
    });

    it("takes a proof for 24 hours", async () => {
      await setUp();
      const proof = await proofFor();

      await expect(
        submit({ proof, now: later(24 * HOUR + MINUTE) })
      ).rejects.toMatchObject(UNVERIFIED);
      expect(
        await submit({ proof, now: later(24 * HOUR - MINUTE) })
      ).toMatchObject({ status: "drafted" });
    });

    it("leaves the proof good for another try when the times are taken", async () => {
      await setUp();
      await submit({ email: HAL, proof: await proofFor(HAL) });
      const proof = await proofFor();

      await expect(submit({ proof })).rejects.toMatchObject({
        code: "CONFLICT",
      });

      expect(
        await submit({ proof, slotStarts: [slot("01:00")] })
      ).toMatchObject({ status: "drafted" });
    });

    it("needs a proof when only the allowed list asks for one", async () => {
      await setUp({ verifyEmail: false, allowedEmails: ["@example.com"] });

      await expect(submit()).rejects.toMatchObject(UNVERIFIED);
      expect(await submit({ proof: await proofFor() })).toMatchObject({
        status: "drafted",
      });
    });

    it("refuses an address that is not allowed", async () => {
      await setUp({ allowedEmails: ["@u.nus.edu"] });

      await expect(submit()).rejects.toMatchObject(NOT_ALLOWED);
    });

    it("refuses an address taken off the list since it was verified", async () => {
      await setUp({ allowedEmails: [GINA] });
      const proof = await proofFor();
      await db.update(event).set({ allowedEmails: [HAL] });

      await expect(submit({ proof })).rejects.toMatchObject(NOT_ALLOWED);
    });

    it("ignores a proof when the event needs none", async () => {
      await setUp({ verifyEmail: false });

      expect(await submit({ proof: "anything" })).toMatchObject({
        status: "drafted",
      });
    });
  });

  it("never asks a guest invited by email for a code, or checks the list", async () => {
    await setUp({ allowedEmails: ["@u.nus.edu"] });
    const { id } = await inviteGuest(db, {
      eventId: booked.eventId,
      name: "Gina",
      email: GINA,
      inviter: { memberId: booked.host.id, name: "Alice" },
      webUrl: WEB_URL,
    });

    const booking = await changeChoices(db, {
      eventId: booked.eventId,
      guestId: id,
      token: await lastEmailedToken(db),
      teamIds: [booked.techId],
      slotStarts: [slot("01:00")],
      now: NOW,
      webUrl: WEB_URL,
    });

    expect(booking.status).toBe("drafted");
  });
});
