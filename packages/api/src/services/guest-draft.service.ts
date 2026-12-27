import type { Database } from "@bmc/db";
import { guestDraft } from "@bmc/db/schema/guest-draft";
import type { GuestDraft } from "@bmc/models/guest";
import { and, eq, sql } from "drizzle-orm";

import { guestDraftSavedEmail } from "../emails/guest-draft-saved";
import { eventNotFound, findEvent, lockEvent } from "./event.service";
import { listForm } from "./form.service";
import { hasGuestWithEmail } from "./guest.service";
import {
  alreadyBooked,
  assertAllowed,
  assertOpenAccess,
  assertProven,
  verifyEmailCode,
} from "./guest-email-code.service";
import { assertTakingChoices, findPublicEvent } from "./guest-slot.service";
import { enqueueEmail } from "./job.service";
import { listTeams } from "./team.service";

// What somebody filled in on an event's open link and saved for later, reached again by
// proving their address with an emailed code.

// Without the teams and questions that have gone since. Its times are left as saved, for the
// guest's page to match against those on offer.
const findDraft = async (
  db: Database,
  eventId: string,
  email: string
): Promise<GuestDraft | null> => {
  const [found, form, teams] = await Promise.all([
    db.query.guestDraft.findFirst({
      where: { eventId, email },
      columns: { name: true, answers: true, teamIds: true, slotStarts: true },
    }),
    listForm(db, eventId),
    listTeams(db, eventId),
  ]);

  if (!found) {
    return null;
  }

  const itemIds = new Set(form.map(({ id }) => id));
  const teamIds = new Set(teams.map(({ id }) => id));

  return {
    ...found,
    answers: found.answers.filter(({ itemId }) => itemIds.has(itemId)),
    teamIds: found.teamIds.filter((id) => teamIds.has(id)),
  };
};

// Entering the code proves the address, which is what gives its draft back.
export const verifyCodeForDraft = async (
  db: Database,
  request: { code: string; email: string; now: Date; slug: string }
): Promise<{ draft: GuestDraft | null; proof: string }> => {
  const { eventId, proof } = await verifyEmailCode(db, request);

  return { draft: await findDraft(db, eventId, request.email), proof };
};

// Replaces the address's draft. The first one emails them the way back to it.
export const saveDraft = async (
  db: Database,
  request: GuestDraft & {
    email: string;
    now: Date;
    proof: string;
    slug: string;
    webUrl: string;
  }
): Promise<void> => {
  const { answers, email, name, slotStarts, teamIds } = request;
  const { id: eventId } = await findPublicEvent(db, request.slug);

  await db.transaction(async (tx) => {
    // The lock keeps a booking by the same address from slipping in between the check and the
    // write. The read is sent behind it on the same connection, so it runs once it is held.
    const [, current] = await Promise.all([
      lockEvent(tx, eventId),
      findEvent(tx, eventId),
    ]);

    if (!current) {
      throw eventNotFound();
    }

    assertOpenAccess(current);
    assertTakingChoices(current, request.now);
    assertAllowed(current, email);
    await assertProven(tx, eventId, request);

    // After the proof, so that only an address's owner learns that it has already booked.
    if (await hasGuestWithEmail(tx, eventId, email)) {
      throw alreadyBooked();
    }

    const draft = { answers, name, slotStarts, teamIds };
    const [saved] = await tx
      .insert(guestDraft)
      .values({ ...draft, eventId, email })
      .onConflictDoUpdate({
        target: [guestDraft.eventId, guestDraft.email],
        set: draft,
      })
      // Postgres sets xmax on a row it updated, and leaves it 0 on one it inserted.
      .returning({ isNew: sql<boolean>`xmax = 0` });

    if (!saved?.isNew) {
      return;
    }

    await enqueueEmail(tx, {
      ...guestDraftSavedEmail({
        eventName: current.name,
        link: `${request.webUrl}/book/${request.slug}`,
      }),
      fromNotcal: true,
      to: email,
    });
  });
};

export const deleteDraft = async (
  db: Database,
  eventId: string,
  email: string
): Promise<void> => {
  await db
    .delete(guestDraft)
    .where(and(eq(guestDraft.eventId, eventId), eq(guestDraft.email, email)));
};
