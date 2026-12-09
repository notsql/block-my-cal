import type { Database } from "@bmc/db";
import { EventMode, EventStatus } from "@bmc/models/event";
import { GuestStatus } from "@bmc/models/guest";

import { moduleError } from "../lib/errors";
import { assignImmediate, feasibleStarts } from "../scheduling/assign";
import type { DraftMeeting, Snapshot } from "../scheduling/types";
import type { BookableEvent } from "./event.service";
import { eventNotFound, findBookableEvent, findEvent } from "./event.service";
import { replaceGuestChoices } from "./guest.service";
import {
  addMeetingGuest,
  insertDraftMeeting,
  leaveDraftMeetings,
} from "./meeting.service";
import { loadSnapshot, lockForAssignment } from "./scheduling.service";
import { countEventTeams } from "./team.service";

// The times a guest can choose, and turning their choices into stored choices and, in
// immediate mode, a draft meeting. Shared by guestBooking and guest.
const MODULE = "guestSlot";

export interface Choices {
  slotStarts: Date[];
  teamIds: string[];
}

export const findPublicEvent = async (
  db: Database,
  slug: string
): Promise<BookableEvent> => {
  const found = await findBookableEvent(db, slug);

  if (!found) {
    throw eventNotFound();
  }

  return found;
};

const assertTakingChoices = (found: BookableEvent, now: Date): void => {
  if (found.status !== EventStatus.Open) {
    throw moduleError(
      MODULE,
      "BAD_REQUEST",
      "This event is not taking bookings"
    );
  }

  const pastDeadline =
    found.mode === EventMode.Bulk &&
    found.bulkDeadline !== null &&
    now >= found.bulkDeadline;

  if (pastDeadline) {
    throw moduleError(
      MODULE,
      "BAD_REQUEST",
      "The deadline for choices has passed"
    );
  }
};

// `counted` is how many of the wanted teams belong to the event.
const assertTeamCount = (
  found: BookableEvent,
  wanted: string[],
  counted: number
): void => {
  if (found.maxTeams !== null && wanted.length > found.maxTeams) {
    throw moduleError(
      MODULE,
      "BAD_REQUEST",
      `Choose at most ${found.maxTeams} teams`
    );
  }

  if (counted !== wanted.length) {
    throw moduleError(MODULE, "NOT_FOUND", "Team not found");
  }
};

const assertTeams = async (
  db: Database,
  found: BookableEvent,
  teamIds: string[]
): Promise<void> => {
  const wanted = [...new Set(teamIds)];

  assertTeamCount(found, wanted, await countEventTeams(db, found.id, wanted));
};

const writeDraft = async (
  db: Database,
  snapshot: Snapshot,
  draft: DraftMeeting,
  eventId: string,
  guestId: string
): Promise<void> => {
  if (draft.meetingId !== null) {
    await addMeetingGuest(db, draft.meetingId, guestId);
    return;
  }

  const userIds = new Map(
    snapshot.members.map(({ id, userId }) => [id, userId])
  );
  const hosts = draft.hostIds.map((memberId) => {
    const userId = userIds.get(memberId);

    if (!userId) {
      throw new Error(`[${MODULE}] Host ${memberId} has no user`);
    }

    return { memberId, userId };
  });

  await insertDraftMeeting(db, {
    eventId,
    startsAt: new Date(draft.startsAt),
    endsAt: new Date(draft.endsAt),
    format: draft.format,
    roomId: draft.roomId,
    teamSetKey: draft.teamSetKey,
    teamIds: draft.teamIds,
    hosts,
    guestId,
  });
};

// Stores a guest's choices and, in immediate mode, drafts their meeting. Takes the
// assignment locks itself, then checks the event and the teams under them, so an organiser
// closing the event or changing its settings cannot slip in between check and write.
export const placeChoices = async (
  db: Database,
  eventId: string,
  guestId: string,
  choices: Choices & { now: Date }
): Promise<void> => {
  const from = choices.now.getTime();
  const starts = [
    ...new Set(choices.slotStarts.map((start) => start.getTime())),
  ].sort((a, b) => a - b);

  const wanted = [...new Set(choices.teamIds)];

  // One round trip: the reads and the draft cleanup are sent behind the locks, and run once
  // they are held. A failed check below rolls the cleanup back with the transaction. The
  // whole event row is read, so the snapshot need not read it again; the snapshot waits for
  // the cleanup, so it does not count the guest's old draft.
  const [, found, counted] = await Promise.all([
    lockForAssignment(db, eventId),
    findEvent(db, eventId),
    countEventTeams(db, eventId, wanted),
    leaveDraftMeetings(db, guestId),
  ]);

  if (!found) {
    throw eventNotFound();
  }

  assertTakingChoices(found, choices.now);
  assertTeamCount(found, wanted, counted);

  const snapshot = await loadSnapshot(db, found.id, found);
  const replaceChoices = (status: GuestStatus) =>
    replaceGuestChoices(db, guestId, {
      teamIds: wanted,
      slotStarts: starts.map((start) => new Date(start)),
      status,
      submittedAt: choices.now,
    });

  if (found.mode === EventMode.Bulk) {
    const feasible = new Set(feasibleStarts(snapshot, choices.teamIds, from));

    if (!starts.every((start) => feasible.has(start))) {
      throw moduleError(
        MODULE,
        "CONFLICT",
        "Some of those times are no longer free"
      );
    }

    await replaceChoices(GuestStatus.Submitted);

    return;
  }

  const draft = assignImmediate(snapshot, {
    teamIds: choices.teamIds,
    slotStarts: starts.filter((start) => start >= from),
  });

  if (!draft) {
    throw moduleError(MODULE, "CONFLICT", "Those times are no longer free");
  }

  // The draft and the choices are written in one round trip.
  await Promise.all([
    writeDraft(db, snapshot, draft, found.id, guestId),
    replaceChoices(GuestStatus.Drafted),
  ]);
};

export const listSlots = async (
  db: Database,
  request: { now: Date; slug: string; teamIds: string[] }
): Promise<Date[]> => {
  const found = await findPublicEvent(db, request.slug);

  assertTakingChoices(found, request.now);
  await assertTeams(db, found, request.teamIds);

  const snapshot = await loadSnapshot(db, found.id);

  return feasibleStarts(snapshot, request.teamIds, request.now.getTime()).map(
    (start) => new Date(start)
  );
};
