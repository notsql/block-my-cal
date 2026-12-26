import type { Database } from "@bmc/db";
import { JobKind } from "@bmc/models/job";
import { z } from "zod";

import type { Email, EmailSender } from "../emails/email";
import {
  findMemberEventId,
  findOrganiserId,
  listMemberEmails,
} from "./event-member.service";
import { findGuest, listGuestEmails } from "./guest.service";
import type { QueuedEmail, Recipient } from "./job.service";
import { claimJobs, failJob, finishJob, MAX_ATTEMPTS } from "./job.service";

// Sends the queued emails. Apart from the queue itself, whose service the guests' and members'
// own services depend on.

const content = { subject: z.string(), text: z.string(), html: z.string() };

// Strict, so a payload naming more than one kind of recipient matches none of them.
const payloadSchema: z.ZodType<QueuedEmail> = z.union([
  z.strictObject({ ...content, guestId: z.string(), replyToId: z.string() }),
  z.strictObject({ ...content, memberId: z.string(), replyToId: z.string() }),
  z.strictObject({ ...content, to: z.string(), replyTo: z.string() }),
  z.strictObject({ ...content, to: z.string(), fromNotcal: z.literal(true) }),
]);

interface Addresses {
  guests: Map<string, string>;
  members: Map<string, string>;
}

// Everyone the emails name, in one round trip.
const findAddresses = async (
  db: Database,
  emails: QueuedEmail[]
): Promise<Addresses> => {
  const guestIds = emails.flatMap((email) =>
    "guestId" in email ? [email.guestId] : []
  );
  const memberIds = emails.flatMap((email) => [
    ...("memberId" in email ? [email.memberId] : []),
    ...("replyToId" in email ? [email.replyToId] : []),
  ]);

  const [guests, members] = await Promise.all([
    listGuestEmails(db, guestIds),
    listMemberEmails(db, memberIds),
  ]);

  return { guests, members };
};

const findEventId = async (
  db: Database,
  who: Recipient
): Promise<string | undefined> => {
  if ("guestId" in who) {
    return (await findGuest(db, who.guestId))?.eventId;
  }

  return await findMemberEventId(db, who.memberId);
};

// Where replies go once the member they were meant for has deleted their account: an
// organiser the event still has, or nobody.
const findOrganiserEmail = async (
  db: Database,
  who: Recipient
): Promise<string | undefined> => {
  const eventId = await findEventId(db, who);

  if (eventId === undefined) {
    return;
  }

  const organiserId = await findOrganiserId(db, eventId);

  if (organiserId === undefined) {
    return;
  }

  return (await listMemberEmails(db, [organiserId])).get(organiserId);
};

// `to` is undefined when the person is no longer in the database.
const addressesOf = async (
  db: Database,
  email: QueuedEmail,
  { guests, members }: Addresses
): Promise<Partial<Pick<Email, "replyTo" | "to">>> => {
  if ("to" in email) {
    return {
      to: email.to,
      replyTo: "replyTo" in email ? email.replyTo : undefined,
    };
  }

  const to =
    "guestId" in email
      ? guests.get(email.guestId)
      : members.get(email.memberId);

  const replyTo = members.get(email.replyToId);

  if (to === undefined || replyTo !== undefined) {
    return { to, replyTo };
  }

  return { to, replyTo: await findOrganiserEmail(db, email) };
};

const runEmailJob = async (
  db: Database,
  send: EmailSender,
  claimed: {
    attempts: number;
    email: QueuedEmail | undefined;
    id: string;
    replyTo?: string;
    to?: string;
  }
): Promise<void> => {
  const { attempts, email, id, replyTo, to } = claimed;

  if (!email) {
    await failJob(db, {
      id,
      attempts: MAX_ATTEMPTS,
      error: new Error(`[email] Job ${id} has no valid payload`),
    });
    return;
  }

  // Whoever it was for has been removed, so there is nobody to tell.
  if (to === undefined) {
    await finishJob(db, id);
    return;
  }

  const { subject, text, html } = email;

  try {
    await send({ to, replyTo, subject, text, html }, id);
  } catch (error) {
    await failJob(db, { id, attempts, error });
    return;
  }

  await finishJob(db, id);
};

// Sends one batch of due emails together, started in the order they were queued. Returns how
// many it claimed, failed ones included.
export const runEmailJobs = async (
  db: Database,
  send: EmailSender
): Promise<number> => {
  const claimed = (await claimJobs(db, [JobKind.EmailSend], new Date())).map(
    ({ attempts, id, payload }) => ({
      attempts,
      id,
      email: payloadSchema.safeParse(payload).data,
    })
  );

  // Looked up together before any is sent, so that the sends start in order.
  const addresses = await findAddresses(
    db,
    claimed.flatMap(({ email }) => email ?? [])
  );

  const addressed = await Promise.all(
    claimed.map(async (one) => ({
      ...one,
      ...(one.email ? await addressesOf(db, one.email, addresses) : {}),
    }))
  );

  await Promise.all(addressed.map((one) => runEmailJob(db, send, one)));

  return claimed.length;
};
