import type { Database } from "@bmc/db";
import { guest } from "@bmc/db/schema/guest";
import type { GuestDraft, SavedGuestDraft } from "@bmc/models/guest";
import { GuestStatus } from "@bmc/models/guest";
import { eq } from "drizzle-orm";

import { moduleError } from "../lib/errors";
import { chosenTimes, guestTimesQuery, timesView } from "../lib/guest-times";
import { newToken } from "../lib/token";
import {
  eventNotFound,
  findEvent,
  lockEvent,
  requiresVerification,
} from "./event.service";
import { hasGuestWithEmail, replaceTeamsAndTimes } from "./guest.service";
import { saveDraftAnswers } from "./guest-answer.service";
import {
  alreadyBooked,
  assertAllowed,
  assertOpenAccess,
  assertProven,
  verifyEmailCode,
} from "./guest-email-code.service";
import type { Choices } from "./guest-slot.service";
import { assertTakingChoices, findPublicEvent } from "./guest-slot.service";
import { listTeams } from "./team.service";

// What somebody filled in on an event's open link and saved for later, reached again by
// proving their address with an emailed code, so only events that verify emails have drafts. It
// is a guest with the status draft.
const MODULE = "guestBooking";

// Its times are left as saved, for the guest's page to match against those on offer.
const findDraft = async (
  db: Database,
  eventId: string,
  email: string
): Promise<SavedGuestDraft | null> => {
  const found = await db.query.guest.findFirst({
    where: { eventId, email, status: GuestStatus.Draft },
    columns: { name: true },
    with: {
      answers: { columns: { itemId: true, value: true } },
      guestTeams: { columns: { teamId: true }, orderBy: { teamId: "asc" } },
      event: { columns: { slotMinutes: true, timeZone: true } },
      ...guestTimesQuery,
    },
  });

  if (!found) {
    return null;
  }

  return {
    name: found.name,
    answers: found.answers,
    teamIds: found.guestTeams.map(({ teamId }) => teamId),
    ...timesView(found.availability, found.event),
  };
};

// Creates the address's draft or renames the one there. Undefined when the address is a real
// guest's: the write itself checks, so one invited in the meantime is never overwritten.
const upsertDraft = async (
  db: Database,
  draft: { email: string; eventId: string; name: string }
): Promise<{ id: string } | undefined> => {
  // The token is thrown away, so no link opens a draft.
  const { hash } = await newToken();
  const [saved] = await db
    .insert(guest)
    .values({ ...draft, tokenHash: hash, status: GuestStatus.Draft })
    .onConflictDoUpdate({
      target: [guest.eventId, guest.email],
      set: { name: draft.name },
      setWhere: eq(guest.status, GuestStatus.Draft),
    })
    .returning({ id: guest.id });

  return saved;
};

// Entering the code proves the address, which is what gives its draft back. An address that is
// already a guest's has no draft: the proof opens its booking instead.
export const verifyCodeForDraft = async (
  db: Database,
  request: { code: string; email: string; now: Date; slug: string }
): Promise<{
  draft: SavedGuestDraft | null;
  hasBooking: boolean;
  proof: string;
}> => {
  const { eventId, proof } = await verifyEmailCode(db, request);

  if (await hasGuestWithEmail(db, eventId, request.email)) {
    return { draft: null, hasBooking: true, proof };
  }

  const draft = await findDraft(db, eventId, request.email);

  return { draft, hasBooking: false, proof };
};

// Replaces the address's draft.
export const saveDraft = async (
  db: Database,
  request: Choices &
    Pick<GuestDraft, "answers" | "name"> & {
      email: string;
      now: Date;
      proof: string;
      slug: string;
    }
): Promise<void> => {
  const { answers, email, name, teamIds } = request;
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

    // Verification may have been turned off since the proof was given.
    if (!requiresVerification(current)) {
      throw moduleError(MODULE, "FORBIDDEN", "This event does not save drafts");
    }

    assertOpenAccess(current);
    assertTakingChoices(current, request.now);
    assertAllowed(current, email);
    await assertProven(tx, eventId, request);

    // After the proof, so that only an address's owner learns that it has already booked.
    const saved = await upsertDraft(tx, { email, eventId, name });

    if (!saved) {
      throw alreadyBooked();
    }

    const teams = await listTeams(tx, eventId);
    const wanted = new Set(teamIds);

    await saveDraftAnswers(tx, { answers, eventId, guestId: saved.id });
    // A stale page may name teams that have gone since, which are dropped.
    await replaceTeamsAndTimes(tx, saved.id, {
      teamIds: teams.map(({ id }) => id).filter((id) => wanted.has(id)),
      times: chosenTimes(request, current),
    });
  });
};
