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
import { findCurrentMember } from "./event-member.service";
import { guestLink, rotateGuestToken, setGuestsStatus } from "./guest.service";
import { enqueueEmails } from "./job.service";
import {
  addMeetingHosts,
  clearAcceptance,
  listMeetings,
  removeMeetingHosts,
  retimeMeetingHosts,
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
const startEdit = async (db: Database, request: Request): Promise<Editing> => {
  await lockForAssignment(db, request.eventId);

  const event = await findEvent(db, request.eventId);

  if (!event) {
    throw eventNotFound();
  }

  const found = await findMeeting(db, request.eventId, request.meetingId);

  if (found.status === MeetingStatus.Cancelled) {
    throw moduleError(MODULE, "CONFLICT", "This meeting is cancelled");
  }

  return { event, found, snapshot: await loadSnapshot(db, request.eventId) };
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

    const incoming = await findCurrentMember(
      tx,
      request.eventId,
      request.toMemberId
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

    await removeMeetingHosts(tx, found.id, [request.fromMemberId]);
    await addMeetingHosts(tx, found.id, {
      startsAt: found.startsAt,
      endsAt: found.endsAt,
      hosts: userIdsOf(editing.snapshot, [request.toMemberId]),
    });
    await updateMeeting(tx, found.id, {
      startsAt: found.startsAt,
      endsAt: found.endsAt,
      roomId: found.room?.id ?? null,
      needsAttention: false,
    });

    const edited = await finishEdit(tx, editing, warnings);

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

    if (
      request.roomId !== null &&
      !(await findRoom(tx, request.eventId, request.roomId))
    ) {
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

    if ((await isWithinEventDates(tx, event.id, moved)) === false) {
      warnings.push({ kind: MeetingIssueKind.OutsideEventDates });
    }

    await updateMeeting(tx, found.id, {
      ...moved,
      roomId: request.roomId,
      needsAttention: false,
    });
    await retimeMeetingHosts(tx, found.id, moved);

    if (found.status !== MeetingStatus.Sent) {
      return await finishEdit(tx, editing, warnings);
    }

    await clearAcceptance(tx, found.id);
    await setGuestsStatus(
      tx,
      found.guests.map(({ id }) => id),
      GuestStatus.Sent
    );

    const edited = await finishEdit(tx, editing, warnings);
    const time = timeOf(event, moved, edited.meeting.room?.name ?? null);
    const tokens = await Promise.all(
      found.guests.map(async ({ id }) => await rotateGuestToken(tx, id))
    );
    const toGuests = found.guests.map((guest, index) =>
      meetingChangedEmail({
        to: guest.email,
        replyTo: request.replyTo,
        eventName: event.name,
        time,
        note: "The time or room has changed. Please accept the new details.",
        link: guestLink(request.webUrl, tokens[index] ?? ""),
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

    await removeMeetingHosts(tx, found.id, removed);
    await addMeetingHosts(tx, found.id, {
      startsAt: found.startsAt,
      endsAt: found.endsAt,
      hosts: userIdsOf(snapshot, added),
    });
    await updateMeeting(tx, found.id, {
      startsAt: found.startsAt,
      endsAt: found.endsAt,
      roomId: repair.roomId,
      needsAttention: false,
    });

    const edited = await finishEdit(tx, editing, []);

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
