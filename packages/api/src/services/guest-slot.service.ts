import type { Database } from "@bmc/db";
import { newId } from "@bmc/db/lib/id";
import { EventMode, EventStatus } from "@bmc/models/event";
import type { OfferedTimes } from "@bmc/models/guest";
import { GuestStatus } from "@bmc/models/guest";
import type { ScheduleResult } from "@bmc/models/meeting";
import type { TimeRange } from "@bmc/models/time-range";

import { noSlotFoundEmail } from "../emails/no-slot-found";
import { moduleError } from "../lib/errors";
import { chosenTimes, toRange, toTimeRange } from "../lib/guest-times";
import {
  assignImmediate,
  feasibleStarts,
  feasibleTimes,
} from "../scheduling/assign";
import { assignBulk } from "../scheduling/bulk";
import { openStarts, openTimes } from "../scheduling/open-times";
import { intersect, roundUp, START_STEP } from "../scheduling/ranges";
import { covers, slotLength } from "../scheduling/slots";
import type { DraftMeeting, Range, Snapshot } from "../scheduling/types";
import type { BookableEvent } from "./event.service";
import {
  eventNotFound,
  findBookableEvent,
  findEvent,
  guestsMayChange,
} from "./event.service";
import {
  findEventGuestByToken,
  guestLink,
  issueGuestTokens,
  listWaitingGuests,
  replaceGuestChoices,
  setGuestsStatus,
  storeGuestTokens,
} from "./guest.service";
import { enqueueEmails } from "./job.service";
import type { DraftMeetingInsert } from "./meeting.service";
import {
  addMeetingGuests,
  insertDraftMeetings,
  leaveDraftMeetings,
  listDraftMeetingIds,
} from "./meeting.service";
import { loadSnapshot, lockForAssignment } from "./scheduling.service";
import { countEventTeams } from "./team.service";

// The times a guest can choose, and turning their choices into stored choices and, in
// immediate mode, a draft meeting. Shared by guestBooking and guest.
const MODULE = "guestSlot";

export interface Choices {
  // From a web app from before times were ranges: each the start of an interview. Only used
  // without `times`.
  slotStarts?: Date[];
  teamIds: string[];
  times?: TimeRange[];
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

// Those who have booked, and whose meeting is not sent.
const BOOKED: GuestStatus[] = [
  GuestStatus.Submitted,
  GuestStatus.Drafted,
  GuestStatus.Unassigned,
];

const isPastDeadline = (found: BookableEvent, now: Date): boolean =>
  found.bulkDeadline !== null && now >= found.bulkDeadline;

const takesLateChanges = (found: BookableEvent): boolean =>
  found.allowLateChanges && guestsMayChange(found);

// Whether an open event lets a guest who already has this status choose again after its
// deadline. Without a status they are new, and nobody new gets in then.
const allowsLateChange = (
  found: BookableEvent,
  status: GuestStatus | undefined
): boolean =>
  found.status === EventStatus.Open &&
  takesLateChanges(found) &&
  status !== undefined &&
  BOOKED.includes(status);

export const assertTakingChoices = (found: BookableEvent, now: Date): void => {
  if (found.status !== EventStatus.Open) {
    throw moduleError(
      MODULE,
      "BAD_REQUEST",
      "This event is not taking bookings"
    );
  }

  if (isPastDeadline(found, now)) {
    throw moduleError(
      MODULE,
      "BAD_REQUEST",
      "The deadline for choices has passed"
    );
  }
};

// `status` is what the guest had before this request; none for somebody new.
export const assertMayChoose = (
  found: BookableEvent,
  now: Date,
  status: GuestStatus | undefined
): void => {
  if (allowsLateChange(found, status)) {
    return;
  }

  assertTakingChoices(found, now);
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

// The row a new draft meeting is inserted as; `userIds` maps each member to their user.
const toDraftInsert = (
  userIds: Map<string, string | null>,
  draft: DraftMeeting,
  placement: { eventId: string; guestId: string; meetingId?: string }
): DraftMeetingInsert => {
  const hosts = draft.hostIds.map((memberId) => {
    const userId = userIds.get(memberId);

    if (!userId) {
      throw new Error(`[${MODULE}] Host ${memberId} has no user`);
    }

    return { memberId, userId };
  });

  return {
    id: placement.meetingId,
    eventId: placement.eventId,
    startsAt: new Date(draft.startsAt),
    endsAt: new Date(draft.endsAt),
    format: draft.format,
    roomId: draft.roomId,
    teamSetKey: draft.teamSetKey,
    teamIds: draft.teamIds,
    hosts,
    guestId: placement.guestId,
  };
};

const userIdsOf = (snapshot: Snapshot): Map<string, string | null> =>
  new Map(snapshot.members.map(({ id, userId }) => [id, userId]));

const writeDraft = async (
  db: Database,
  snapshot: Snapshot,
  draft: DraftMeeting,
  eventId: string,
  guestId: string
): Promise<void> => {
  if (draft.meetingId !== null) {
    await addMeetingGuests(db, [{ meetingId: draft.meetingId, guestId }]);
    return;
  }

  await insertDraftMeetings(db, [
    toDraftInsert(userIdsOf(snapshot), draft, { eventId, guestId }),
  ]);
};

const lasts = ({ endsAt, startsAt }: Range, length: number): boolean =>
  endsAt - startsAt >= length;

// When a guest with these teams could be interviewed or, while that is never, whenever the
// event is open.
const offeredTimes = (
  snapshot: Snapshot,
  teamIds: string[],
  from: number
): { isNoneFree: boolean; times: Range[] } => {
  const free = feasibleTimes(snapshot, teamIds, from);

  if (free.length > 0) {
    return { isNoneFree: false, times: free };
  }

  return { isNoneFree: true, times: openTimes(snapshot.event, from) };
};

const areInside = (offered: Range[], ranges: Range[]): boolean =>
  ranges.every((range) => covers(offered, range));

// Stores a guest's choices and, in immediate mode, drafts their meeting. While their teams
// have no free time at all, any open time is taken and the guest waits. Takes the
// assignment locks itself, then checks the event and the teams under them, so a member
// closing the event or changing its settings cannot slip in between check and write.
// `previousStatus` is an existing guest's, read behind the event lock before this request
// changed anything; a new guest has none, though their row already says submitted.
export const placeChoices = async (
  db: Database,
  eventId: string,
  guestId: string,
  choices: Choices & { now: Date; previousStatus?: GuestStatus }
): Promise<void> => {
  const from = choices.now.getTime();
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

  assertMayChoose(found, choices.now, choices.previousStatus);
  assertTeamCount(found, wanted, counted);

  const times = chosenTimes(choices, found);
  const length = slotLength(found);

  if (!times.map(toRange).some((range) => lasts(range, length))) {
    throw moduleError(
      MODULE,
      "BAD_REQUEST",
      `Choose a time at least ${found.slotMinutes} minutes long`
    );
  }

  // No meeting starts between now and the next step, so that time is past too.
  const upcoming = intersect(times.map(toRange), [
    {
      startsAt: roundUp(from, START_STEP),
      endsAt: Number.POSITIVE_INFINITY,
    },
  ]);

  if (!upcoming.some((range) => lasts(range, length))) {
    throw moduleError(MODULE, "CONFLICT", "Those times are no longer free");
  }

  const snapshot = await loadSnapshot(db, found.id, found);
  const replaceChoices = (status: GuestStatus) =>
    replaceGuestChoices(db, guestId, {
      teamIds: wanted,
      times,
      status,
      submittedAt: choices.now,
    });

  if (found.mode === EventMode.Bulk) {
    const offered = offeredTimes(snapshot, wanted, from);

    if (!areInside(offered.times, upcoming)) {
      throw moduleError(
        MODULE,
        "CONFLICT",
        "Some of those times are no longer free"
      );
    }

    await replaceChoices(GuestStatus.Submitted);

    return;
  }

  const draft = assignImmediate(
    snapshot,
    { teamIds: wanted, times: upcoming },
    from
  );

  if (!draft) {
    const offered = offeredTimes(snapshot, wanted, from);

    if (!(offered.isNoneFree && areInside(offered.times, upcoming))) {
      throw moduleError(MODULE, "CONFLICT", "Those times are no longer free");
    }

    await replaceChoices(GuestStatus.Submitted);

    return;
  }

  // The draft and the choices are written in one round trip.
  await Promise.all([
    writeDraft(db, snapshot, draft, found.id, guestId),
    replaceChoices(GuestStatus.Drafted),
  ]);
};

// Drafts a meeting for every guest still waiting for one, hardest to place first (step 5).
// Nothing is sent: the drafts are reviewed first. Guests none of whose times fit
// become unassigned, and those newly so are emailed; while they can still choose again, with a
// new link to do so. Given `guestIds`, it touches only those of them who are
// waiting.
export const scheduleWaitingGuests = async (
  db: Database,
  request: {
    eventId: string;
    guestIds?: string[];
    now: Date;
    replyToId: string;
    webUrl: string;
  }
): Promise<ScheduleResult> =>
  await db.transaction(async (tx) => {
    const from = request.now.getTime();

    // One round trip: every read is sent behind the locks, and runs once they are held.
    const [, found, waiting, snapshot] = await Promise.all([
      lockForAssignment(tx, request.eventId),
      findEvent(tx, request.eventId),
      listWaitingGuests(tx, request.eventId, request.guestIds),
      loadSnapshot(tx, request.eventId),
    ]);

    if (!found) {
      throw eventNotFound();
    }

    const { placed, unplaced } = assignBulk(
      snapshot,
      waiting.map((guest) => ({
        id: guest.id,
        teamIds: guest.teamIds,
        times: guest.times.map(toRange),
      })),
      { from, newMeetingId: () => newId("mtg") }
    );
    const unplacedIds = new Set(unplaced);
    const newlyUnplaced = waiting.filter(
      (guest) =>
        unplacedIds.has(guest.id) && guest.status === GuestStatus.Submitted
    );
    // Hashed before the writes, so the new links are stored in the same round trip.
    const canChooseAgain =
      found.status === EventStatus.Open &&
      (takesLateChanges(found) || !isPastDeadline(found, request.now));
    const issued = canChooseAgain
      ? await issueGuestTokens(newlyUnplaced.map(({ id }) => id))
      : [];
    const tokens = new Map(
      issued.map(({ guestId, token }) => [guestId, token])
    );
    const linkFor = (guestId: string): string | null => {
      const token = tokens.get(guestId);

      return token === undefined ? null : guestLink(request.webUrl, token);
    };
    const userIds = userIdsOf(snapshot);
    const created = placed.filter(({ draft }) => draft.meetingId === null);
    const joined = placed.filter(({ draft }) => draft.meetingId !== null);

    // Every write in one round trip, one statement per table. New meetings go first, so the
    // guests joining meetings drafted earlier in the run find them.
    await Promise.all([
      insertDraftMeetings(
        tx,
        created.map(({ draft, guestId, meetingId }) =>
          toDraftInsert(userIds, draft, {
            eventId: found.id,
            guestId,
            meetingId,
          })
        )
      ),
      addMeetingGuests(
        tx,
        joined.map(({ guestId, meetingId }) => ({ guestId, meetingId }))
      ),
      setGuestsStatus(
        tx,
        placed.map(({ guestId }) => guestId),
        GuestStatus.Drafted
      ),
      setGuestsStatus(
        tx,
        newlyUnplaced.map(({ id }) => id),
        GuestStatus.Unassigned
      ),
      storeGuestTokens(tx, issued),
      enqueueEmails(
        tx,
        newlyUnplaced.map(({ id }) => ({
          ...noSlotFoundEmail({ eventName: found.name, link: linkFor(id) }),
          guestId: id,
          replyToId: request.replyToId,
        }))
      ),
    ]);

    return { scheduled: placed.length, unplaced: unplaced.length };
  });

interface SlotRequest {
  now: Date;
  slug: string;
  teamIds: string[];
  // From a guest's own link.
  token?: string;
}

// The snapshot as if a guest had left these meetings, as they do when they choose again.
const withoutGuest = (snapshot: Snapshot, meetingIds: string[]): Snapshot => {
  if (meetingIds.length === 0) {
    return snapshot;
  }

  const meetings = snapshot.meetings
    .map((found) =>
      meetingIds.includes(found.id)
        ? { ...found, guestCount: found.guestCount - 1 }
        : found
    )
    .filter(({ guestCount, id }) => guestCount > 0 || !meetingIds.includes(id));

  return { ...snapshot, meetings };
};

// Checks that these teams' times may be asked for, then loads what they depend on.
const loadForTimes = async (
  db: Database,
  request: SlotRequest
): Promise<Snapshot> => {
  const found = await findPublicEvent(db, request.slug);
  const caller = request.token
    ? await findEventGuestByToken(db, found.id, request.token)
    : undefined;

  assertMayChoose(found, request.now, caller?.status);

  // The snapshot holds the event's teams, so checking the choice costs no extra round trip.
  const [loaded, draftIds] = await Promise.all([
    loadSnapshot(db, found.id),
    caller ? listDraftMeetingIds(db, caller.id) : [],
  ]);
  const wanted = [...new Set(request.teamIds)];
  const known = new Set(loaded.teams.map(({ id }) => id));

  assertTeamCount(found, wanted, wanted.filter((id) => known.has(id)).length);

  return withoutGuest(loaded, draftIds);
};

// The times to choose ranges from.
export const listOfferedTimes = async (
  db: Database,
  request: SlotRequest
): Promise<OfferedTimes> => {
  const snapshot = await loadForTimes(db, request);
  const { isNoneFree, times } = offeredTimes(
    snapshot,
    request.teamIds,
    request.now.getTime()
  );

  return { isNoneFree, times: times.map(toTimeRange) };
};

const toDates = (starts: number[]): Date[] =>
  starts.map((start) => new Date(start));

// The two below serve the web app from before times were ranges, which picks whole slots.
export const listSlots = async (
  db: Database,
  request: SlotRequest
): Promise<Date[]> => {
  const snapshot = await loadForTimes(db, request);

  return toDates(
    feasibleStarts(snapshot, request.teamIds, request.now.getTime())
  );
};

// Every time the event allows, for teams with no free time at all; none while they have any.
export const listOpenSlots = async (
  db: Database,
  request: SlotRequest
): Promise<Date[]> => {
  const snapshot = await loadForTimes(db, request);
  const from = request.now.getTime();

  if (feasibleTimes(snapshot, request.teamIds, from).length > 0) {
    return [];
  }

  return toDates(openStarts(snapshot.event, from));
};
