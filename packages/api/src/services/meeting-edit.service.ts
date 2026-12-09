import type { Database } from "@bmc/db";
import type { Event } from "@bmc/db/schema/event";
import { MemberStatus } from "@bmc/models/event-member";
import { GuestStatus } from "@bmc/models/guest";
import type {
  MeetingEdit,
  MeetingIssue,
  MeetingView,
} from "@bmc/models/meeting";
import {
  MeetingFormat,
  MeetingIssueKind,
  MeetingStatus,
} from "@bmc/models/meeting";

import type { Email } from "../emails/email";
import { meetingChangedEmail } from "../emails/meeting-changed";
import type { MeetingTime } from "../emails/meeting-time";
import { moduleError } from "../lib/errors";
import { checkMeeting } from "../scheduling/check";
import { repairMeeting } from "../scheduling/repair";
import type { Snapshot } from "../scheduling/types";
import { eventNotFound, findEvent, isWithinEventDates } from "./event.service";
import { guestLink, rotateGuestTokens, setGuestsStatus } from "./guest.service";
import { enqueueEmails } from "./job.service";
import {
  addMeetingHosts,
  clearAcceptance,
  listMeetings,
  removeMeetingHosts,
  retimeMeetingHosts,
  setMeetingRooms,
  updateMeeting,
} from "./meeting.service";
import { findRoom } from "./room.service";
import { loadSnapshot, lockForAssignment } from "./scheduling.service";

// Organisers' and hosts' edits by hand. Double bookings are refused; anything else the
// engine would not do is allowed and returned as a warning.
const MODULE = "meeting";

const NOTE_FOR_GUESTS = "Here are the latest details.";
const NOTE_ADDED = "You have been added to its panel.";
const NOTE_REMOVED = "You are no longer on its panel.";

export interface Editing {
  event: Event;
  found: MeetingView;
  snapshot: Snapshot;
}

interface Request {
  eventId: string;
  meetingId: string;
  replyTo: string;
}

const meetingNotFound = () =>
  moduleError(MODULE, "NOT_FOUND", "Meeting not found");

const findMeeting = async (
  db: Database,
  eventId: string,
  meetingId: string
): Promise<MeetingView> => {
  const [found] = await listMeetings(db, eventId, { meetingIds: [meetingId] });

  if (!found) {
    throw meetingNotFound();
  }

  return found;
};

// Locks as the engine does, so an edit and an assignment cannot both take the same host.
// The reads are sent behind the locks in one round trip, and run once the locks are held.
const startEdit = async (db: Database, request: Request): Promise<Editing> => {
  const [, event, [found], snapshot] = await Promise.all([
    lockForAssignment(db, request.eventId),
    findEvent(db, request.eventId),
    listMeetings(db, request.eventId, { meetingIds: [request.meetingId] }),
    loadSnapshot(db, request.eventId),
  ]);

  if (!event) {
    throw eventNotFound();
  }

  if (!found) {
    throw meetingNotFound();
  }

  if (found.status === MeetingStatus.Cancelled) {
    throw moduleError(MODULE, "CONFLICT", "This meeting is cancelled");
  }

  return { event, found, snapshot };
};

export const hostIdsOf = (found: MeetingView): string[] =>
  found.hosts.map(({ memberId }) => memberId);

const timeOf = (
  event: Event,
  meeting: { endsAt: Date; startsAt: Date },
  roomName: string | null
): MeetingTime => ({
  startsAt: meeting.startsAt,
  endsAt: meeting.endsAt,
  timeZone: event.timeZone,
  roomName,
});

const assertNoDoubleBooking = (
  editing: Editing,
  proposed: {
    endsAt: Date;
    hostIds: string[];
    roomId: string | null;
    startsAt: Date;
  }
): MeetingIssue[] => {
  const { conflicts, warnings } = checkMeeting(editing.snapshot, {
    id: editing.found.id,
    startsAt: proposed.startsAt.getTime(),
    endsAt: proposed.endsAt.getTime(),
    format: editing.found.format,
    roomId: proposed.roomId,
    teamIds: editing.found.teamIds,
    hostIds: proposed.hostIds,
  });

  if (conflicts.length > 0) {
    throw moduleError(
      MODULE,
      "CONFLICT",
      "A host or the room is already in another meeting at that time"
    );
  }

  return warnings;
};

export const userIdsOf = (
  snapshot: Snapshot,
  memberIds: string[]
): { memberId: string; userId: string }[] => {
  const users = new Map(snapshot.members.map(({ id, userId }) => [id, userId]));

  return memberIds.map((memberId) => {
    const userId = users.get(memberId);

    if (!userId) {
      throw new Error(`[${MODULE}] Host ${memberId} has no user`);
    }

    return { memberId, userId };
  });
};

// New host rows for the meeting, copying its times.
export const hostingsOf = (
  snapshot: Snapshot,
  found: MeetingView,
  memberIds: string[]
) =>
  userIdsOf(snapshot, memberIds).map((host) => ({
    ...host,
    meetingId: found.id,
    startsAt: found.startsAt,
    endsAt: found.endsAt,
  }));

// Swaps and reassignments keep the time: guests are told the panel changed, and hosts
// that joined or left are told too.
export const panelChangeEmails = (
  editing: Editing,
  updated: MeetingView,
  change: { added: string[]; removed: string[]; replyTo: string }
): Email[] => {
  const time = timeOf(editing.event, updated, updated.room?.name ?? null);
  const emailOf = new Map(
    [...editing.found.hosts, ...updated.hosts].map(({ memberId, email }) => [
      memberId,
      email,
    ])
  );
  const told = [
    ...updated.guests.map(({ email }) => ({
      to: email,
      note: NOTE_FOR_GUESTS,
    })),
    ...change.added.map((id) => ({ to: emailOf.get(id), note: NOTE_ADDED })),
    ...change.removed.map((id) => ({
      to: emailOf.get(id),
      note: NOTE_REMOVED,
    })),
  ];

  return told.flatMap(({ to, note }) =>
    to
      ? [
          meetingChangedEmail({
            to,
            note,
            replyTo: change.replyTo,
            eventName: editing.event.name,
            time,
          }),
        ]
      : []
  );
};

const finishEdit = async (
  db: Database,
  editing: Editing,
  warnings: MeetingIssue[]
): Promise<MeetingEdit> => ({
  meeting: await findMeeting(db, editing.event.id, editing.found.id),
  warnings,
});

export const swapHost = async (
  db: Database,
  request: Request & { fromMemberId: string; toMemberId: string }
): Promise<MeetingEdit> =>
  await db.transaction(async (tx) => {
    const editing = await startEdit(tx, request);
    const { found } = editing;
    const current = hostIdsOf(found);

    if (!current.includes(request.fromMemberId)) {
      throw moduleError(MODULE, "NOT_FOUND", "Host not on this meeting");
    }

    if (current.includes(request.toMemberId)) {
      throw moduleError(
        MODULE,
        "CONFLICT",
        "That host is already on this meeting"
      );
    }

    const incoming = editing.snapshot.members.find(
      ({ id }) => id === request.toMemberId
    );

    if (!incoming) {
      throw moduleError(MODULE, "NOT_FOUND", "Member not found");
    }

    if (incoming.status !== MemberStatus.Active) {
      throw moduleError(
        MODULE,
        "BAD_REQUEST",
        "Only members who have accepted their invitation can host"
      );
    }

    const hostIds = current.map((id) =>
      id === request.fromMemberId ? request.toMemberId : id
    );
    const warnings = assertNoDoubleBooking(editing, {
      startsAt: found.startsAt,
      endsAt: found.endsAt,
      roomId: found.room?.id ?? null,
      hostIds,
    });

    // Sent in one round trip, in this order, so the re-read sees the writes.
    const [, , , edited] = await Promise.all([
      removeMeetingHosts(tx, [
        { meetingId: found.id, memberId: request.fromMemberId },
      ]),
      addMeetingHosts(
        tx,
        hostingsOf(editing.snapshot, found, [request.toMemberId])
      ),
      setMeetingRooms(tx, [
        { meetingId: found.id, roomId: found.room?.id ?? null },
      ]),
      finishEdit(tx, editing, warnings),
    ]);

    if (found.status === MeetingStatus.Sent) {
      await enqueueEmails(
        tx,
        panelChangeEmails(editing, edited.meeting, {
          added: [request.toMemberId],
          removed: [request.fromMemberId],
          replyTo: request.replyTo,
        })
      );
    }

    return edited;
  });

// Keeps the meeting's length. A sent meeting's guests must accept the new time, so each
// gets a new link to do it with.
export const moveMeeting = async (
  db: Database,
  request: Request & { roomId: string | null; startsAt: Date; webUrl: string }
): Promise<MeetingEdit> =>
  await db.transaction(async (tx) => {
    const editing = await startEdit(tx, request);
    const { found, event } = editing;
    const length = found.endsAt.getTime() - found.startsAt.getTime();
    const moved = {
      startsAt: request.startsAt,
      endsAt: new Date(request.startsAt.getTime() + length),
    };

    const [room, within] = await Promise.all([
      request.roomId === null
        ? null
        : findRoom(tx, request.eventId, request.roomId),
      isWithinEventDates(tx, event.id, moved),
    ]);

    if (request.roomId !== null && !room) {
      throw moduleError(MODULE, "NOT_FOUND", "Room not found");
    }

    if (request.roomId !== null && found.format === MeetingFormat.Online) {
      throw moduleError(MODULE, "BAD_REQUEST", "Online meetings have no room");
    }

    const warnings = assertNoDoubleBooking(editing, {
      ...moved,
      roomId: request.roomId,
      hostIds: hostIdsOf(found),
    });

    if (within === false) {
      warnings.push({ kind: MeetingIssueKind.OutsideEventDates });
    }

    const writeMove = () =>
      Promise.all([
        updateMeeting(tx, found.id, {
          ...moved,
          roomId: request.roomId,
          needsAttention: false,
        }),
        retimeMeetingHosts(tx, found.id, moved),
      ]);

    // Each set of writes is sent in one round trip, in order, so the re-read sees them.
    if (found.status !== MeetingStatus.Sent) {
      const [, edited] = await Promise.all([
        writeMove(),
        finishEdit(tx, editing, warnings),
      ]);

      return edited;
    }

    const guestIds = found.guests.map(({ id }) => id);
    const [, , , edited, tokens] = await Promise.all([
      writeMove(),
      clearAcceptance(tx, found.id),
      setGuestsStatus(tx, guestIds, GuestStatus.Sent),
      finishEdit(tx, editing, warnings),
      rotateGuestTokens(tx, guestIds),
    ]);
    const time = timeOf(event, moved, edited.meeting.room?.name ?? null);
    const toGuests = found.guests.map((guest) =>
      meetingChangedEmail({
        to: guest.email,
        replyTo: request.replyTo,
        eventName: event.name,
        time,
        note: "The time or room has changed. Please accept the new details.",
        link: guestLink(request.webUrl, tokens.get(guest.id) ?? ""),
      })
    );
    const toHosts = edited.meeting.hosts.map(({ email }) =>
      meetingChangedEmail({
        to: email,
        replyTo: request.replyTo,
        eventName: event.name,
        time,
        note: NOTE_FOR_GUESTS,
      })
    );

    await enqueueEmails(tx, [...toGuests, ...toHosts]);

    return edited;
  });

// Forms the panel and chooses the room again at the meeting's time, as the engine would.
export const reassignMeeting = async (
  db: Database,
  request: Request
): Promise<MeetingEdit> =>
  await db.transaction(async (tx) => {
    const editing = await startEdit(tx, request);
    const { found, snapshot } = editing;
    const repair = repairMeeting(
      { ...snapshot, event: { ...snapshot.event, autoReassign: true } },
      found.id
    );

    if (!repair) {
      throw moduleError(
        MODULE,
        "CONFLICT",
        "No panel or room fits this meeting's time"
      );
    }

    const current = hostIdsOf(found);
    const added = repair.hostIds.filter((id) => !current.includes(id));
    const removed = current.filter((id) => !repair.hostIds.includes(id));

    // Sent in one round trip, in this order, so the re-read sees the writes.
    const [, , , edited] = await Promise.all([
      removeMeetingHosts(
        tx,
        removed.map((memberId) => ({ meetingId: found.id, memberId }))
      ),
      addMeetingHosts(tx, hostingsOf(snapshot, found, added)),
      setMeetingRooms(tx, [{ meetingId: found.id, roomId: repair.roomId }]),
      finishEdit(tx, editing, []),
    ]);

    if (found.status === MeetingStatus.Sent && repair.changed) {
      await enqueueEmails(
        tx,
        panelChangeEmails(editing, edited.meeting, {
          added,
          removed,
          replyTo: request.replyTo,
        })
      );
    }

    return edited;
  });
