import type { Database } from "@bmc/db";
import { guestEmailCode } from "@bmc/db/schema/guest-email-code";
import { EventAccess } from "@bmc/models/event";
import { and, eq, gt, isNull, lt, lte, or, sql } from "drizzle-orm";

import { guestEmailCodeEmail } from "../emails/guest-email-code";
import { moduleError } from "../lib/errors";
import { hashToken, newToken } from "../lib/token";
import type { BookableEvent } from "./event.service";
import {
  eventNotFound,
  findEventBySlug,
  requiresVerification,
} from "./event.service";
import { hasGuestWithEmail } from "./guest.service";
import { assertTakingChoices } from "./guest-slot.service";
import { enqueueEmail } from "./job.service";

// Who may book through an event's open link: addresses on its allowed list, proven by a code
// emailed to them. Entering the code gives a proof, which the booking then carries.
const MODULE = "guestBooking";

const CODE_DIGITS = 6;
const CODE_LIFETIME_MS = 10 * 60_000;
const PROOF_LIFETIME_MS = 24 * 60 * 60_000;
const MAX_FAILED_ATTEMPTS = 5;

export const alreadyBooked = () =>
  moduleError(
    MODULE,
    "CONFLICT",
    "This email has already booked; use the link we sent to it"
  );

export const assertOpenAccess = (found: BookableEvent): void => {
  if (found.access !== EventAccess.Open) {
    throw moduleError(
      MODULE,
      "BAD_REQUEST",
      "This event is by invitation only"
    );
  }
};

const findEventOrThrow = async (
  db: Database,
  slug: string
): Promise<BookableEvent> => {
  const found = await findEventBySlug(db, slug);

  if (!found) {
    throw eventNotFound();
  }

  return found;
};

// A domain entry starts with its @, so it matches that exact domain and no subdomain.
export const assertAllowed = (
  { allowedEmails }: Pick<BookableEvent, "allowedEmails">,
  email: string
): void => {
  if (allowedEmails.length === 0) {
    return;
  }

  const domain = email.slice(email.lastIndexOf("@"));

  if (!(allowedEmails.includes(email) || allowedEmails.includes(domain))) {
    throw moduleError(
      MODULE,
      "FORBIDDEN",
      "This event only takes bookings from certain email addresses"
    );
  }
};

const newCode = (): string => {
  const [random = 0] = crypto.getRandomValues(new Uint32Array(1));

  return String(random % 10 ** CODE_DIGITS).padStart(CODE_DIGITS, "0");
};

const deleteExpiredCodes = async (
  db: Database,
  eventId: string,
  now: Date
): Promise<void> => {
  await db
    .delete(guestEmailCode)
    .where(
      and(
        eq(guestEmailCode.eventId, eventId),
        lte(guestEmailCode.codeExpiresAt, now),
        or(
          isNull(guestEmailCode.proofExpiresAt),
          lte(guestEmailCode.proofExpiresAt, now)
        )
      )
    );
};

// Says nothing of whether the address has already booked: only its owner may learn that.
export const sendEmailCode = async (
  db: Database,
  // `forDraft` is for saving a draft, which needs a proven address on any event.
  request: { email: string; forDraft?: boolean; now: Date; slug: string }
): Promise<void> => {
  const { email, now } = request;
  const found = await findEventOrThrow(db, request.slug);

  assertOpenAccess(found);
  assertTakingChoices(found, now);

  if (!(request.forDraft || requiresVerification(found))) {
    throw moduleError(
      MODULE,
      "BAD_REQUEST",
      "This event does not ask for a verification code"
    );
  }

  assertAllowed(found, email);

  const code = newCode();
  const fresh = {
    codeHash: await hashToken(code),
    codeExpiresAt: new Date(now.getTime() + CODE_LIFETIME_MS),
    failedAttempts: 0,
    proofHash: null,
    proofExpiresAt: null,
  };

  // On its own rather than in the transaction below, so that two requests each holding their
  // own row never wait for the other's.
  await deleteExpiredCodes(db, found.id, now);

  await db.transaction(async (tx) => {
    await tx
      .insert(guestEmailCode)
      .values({ ...fresh, eventId: found.id, email })
      .onConflictDoUpdate({
        target: [guestEmailCode.eventId, guestEmailCode.email],
        set: fresh,
      });
    await enqueueEmail(tx, {
      ...guestEmailCodeEmail({ code, eventName: found.name }),
      fromNotcal: true,
      to: email,
    });
  });
};

// One statement checks the code, counts a wrong one and uses up a right one, so guesses sent
// together take turns at the row and cannot get past the limit. It is not in a transaction
// with the refusal, which would undo the count.
export const verifyEmailCode = async (
  db: Database,
  request: { code: string; email: string; now: Date; slug: string }
): Promise<{ eventId: string; proof: string }> => {
  const { email, now } = request;
  const [found, codeHash, { token: proof, hash: proofHash }] =
    await Promise.all([
      findEventOrThrow(db, request.slug),
      hashToken(request.code),
      newToken(),
    ]);
  const proofExpiresAt = new Date(now.getTime() + PROOF_LIFETIME_MS);
  const isRight = eq(guestEmailCode.codeHash, codeHash);

  const [tried] = await db
    .update(guestEmailCode)
    .set({
      failedAttempts: sql`${guestEmailCode.failedAttempts} + case when ${isRight} then 0 else 1 end`,
      proofHash: sql`case when ${isRight} then ${proofHash} end`,
      proofExpiresAt: sql`case when ${isRight} then ${proofExpiresAt.toISOString()}::timestamptz end`,
    })
    .where(
      and(
        eq(guestEmailCode.eventId, found.id),
        eq(guestEmailCode.email, email),
        gt(guestEmailCode.codeExpiresAt, now),
        lt(guestEmailCode.failedAttempts, MAX_FAILED_ATTEMPTS),
        isNull(guestEmailCode.proofHash)
      )
    )
    .returning({ proofHash: guestEmailCode.proofHash });

  if (!tried) {
    throw moduleError(
      MODULE,
      "BAD_REQUEST",
      "That code has expired; ask for a new one"
    );
  }

  if (tried.proofHash === null) {
    throw moduleError(MODULE, "BAD_REQUEST", "That code is not right");
  }

  if (await hasGuestWithEmail(db, found.id, email)) {
    throw alreadyBooked();
  }

  return { eventId: found.id, proof };
};

// Whatever the event asks for: the proof must be live, and for this event and address.
export const assertProven = async (
  db: Database,
  eventId: string,
  request: { email: string; now: Date; proof?: string }
): Promise<void> => {
  const verified =
    request.proof === undefined
      ? undefined
      : await db.query.guestEmailCode.findFirst({
          where: {
            eventId,
            email: request.email,
            proofHash: await hashToken(request.proof),
            proofExpiresAt: { gt: request.now },
          },
          columns: { id: true },
        });

  if (!verified) {
    throw moduleError(MODULE, "FORBIDDEN", "Verify your email first");
  }
};

// Refuses an address that the event's rules keep out of its open link.
export const assertMayBook = async (
  db: Database,
  found: Pick<BookableEvent, "allowedEmails" | "id" | "verifyEmail">,
  request: { email: string; now: Date; proof?: string }
): Promise<void> => {
  if (!requiresVerification(found)) {
    return;
  }

  assertAllowed(found, request.email);
  await assertProven(db, found.id, request);
};

export const deleteEmailCode = async (
  db: Database,
  eventId: string,
  email: string
): Promise<void> => {
  await db
    .delete(guestEmailCode)
    .where(
      and(eq(guestEmailCode.eventId, eventId), eq(guestEmailCode.email, email))
    );
};
