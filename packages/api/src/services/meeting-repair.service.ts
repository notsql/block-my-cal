import type { Database } from "@bmc/db";
import type { Event } from "@bmc/db/schema/event";
import type { BlockView, Owner } from "@bmc/models/availability-block";
import type { EventSettings } from "@bmc/models/event";
import type { MemberView } from "@bmc/models/event-member";
import { MeetingStatus } from "@bmc/models/meeting";

import type { TimeRange } from "@bmc/models/time-range";
import type { RepairCause } from "../scheduling/repair";
import { affectedMeetings, repairMeetings } from "../scheduling/repair";
import type { Snapshot } from "../scheduling/types";
import { setBlocks } from "./availability-block.service";
import { enqueueCalendarSync } from "./connection.service";
import { eventNotFound, findEvent, updateEvent } from "./event.service";
import { removeMember, setMemberTeams } from "./event-member.service";
import type { QueuedEmail } from "./job.service";
import { enqueueEmails } from "./job.service";
import {
  addMeetingHosts,
  flagMeetings,
  listMeetings,
  listUpcomingHostedIds,
  removeHostFromMeetings,
  removeMeetingHosts,
  setMeetingRooms,
} from "./meeting.service";
import {
  hostIdsOf,
  hostingsOf,
  panelChangeEmails,
} from "./meeting-edit.service";
import { loadSnapshot, lockForAssignment } from "./scheduling.service";

// Step 6, run after a change that can break meetings still to come. Only the meetings the
// change broke are repaired, so meetings arranged by hand elsewhere are left as they are.
// Each change runs in the same transaction as its repairs, under the assignment locks.

interface Repairing {
  now: Date;
  replyToId: string;
}

const orNotFound = (found: Event | undefined): Event => {
  if (!found) {
    throw eventNotFound();
  }

  return found;
};

const findEventOrThrow = async (
  db: Database,
  eventId: string
): Promise<Event> => orNotFound(await findEvent(db, eventId));

// Repairs the meetings, earliest first. One that cannot be repaired, or needs a change while
// auto-reassign is off, is flagged for attention. Sent meetings whose panel changed are
// announced. Each kind of write covers every meeting in one statement.
const repairAll = async (
  db: Database,
  request: Repairing & {
    event: Event;
    meetingIds: string[];
    snapshot: Snapshot;
    // Meetings whose calendar entry changed whether or not they are repaired.
    syncIds?: string[];
  }
): Promise<void> => {
  if (request.meetingIds.length === 0) {
    return;
  }

  const { event, snapshot } = request;
  const before = new Map(
    (await listMeetings(db, event.id, { meetingIds: request.meetingIds })).map(
      (found) => [found.id, found]
    )
  );
  const results = repairMeetings(
    snapshot,
    request.meetingIds,
    request.now.getTime()
  );
  const repaired = results.flatMap(({ meetingId, repair }) => {
    const found = before.get(meetingId);

    if (!(repair && found)) {
      return [];
    }

    const current = hostIdsOf(found);

    return [
      {
        found,
        repair,
        added: repair.hostIds.filter((id) => !current.includes(id)),
        removed: current.filter((id) => !repair.hostIds.includes(id)),
      },
    ];
  });

  const announced = repaired.filter(
    ({ found, repair }) => repair.changed && found.status === MeetingStatus.Sent
  );

  // The writes and the re-read of the announced meetings go in one round trip, in this
  // order, so the re-read sees the writes.
  const [, , , , updatedMeetings] = await Promise.all([
    flagMeetings(
      db,
      results.flatMap(({ meetingId, repair }) => (repair ? [] : [meetingId]))
    ),
    removeMeetingHosts(
      db,
      repaired.flatMap(({ found, removed }) =>
        removed.map((memberId) => ({ meetingId: found.id, memberId }))
      )
    ),
    addMeetingHosts(
      db,
      repaired.flatMap(({ found, added }) => hostingsOf(snapshot, found, added))
    ),
    setMeetingRooms(
      db,
      repaired.map(({ found, repair }) => ({
        meetingId: found.id,
        roomId: repair.roomId,
      }))
    ),
    announced.length === 0
      ? []
      : listMeetings(db, event.id, {
          meetingIds: announced.map(({ found }) => found.id),
        }),
  ]);

  await enqueueCalendarSync(db, event.id, [
    ...announced.map(({ found }) => found.id),
    ...(request.syncIds ?? []),
  ]);

  if (announced.length === 0) {
    return;
  }

  const after = new Map(
    updatedMeetings.map((updated) => [updated.id, updated])
  );
  const emails = announced.flatMap(
    ({ found, added, removed }): QueuedEmail[] => {
      const updated = after.get(found.id);

      if (!updated) {
        return [];
      }

      return panelChangeEmails({ event, found, snapshot }, updated, {
        added,
        removed,
        replyToId: request.replyToId,
      });
    }
  );

  await enqueueEmails(db, emails);
};

const repairCause = async (
  db: Database,
  request: Repairing & { cause: RepairCause; event: Event }
): Promise<void> => {
  const snapshot = await loadSnapshot(db, request.event.id, request.event);

  await repairAll(db, {
    ...request,
    snapshot,
    meetingIds: affectedMeetings(
      snapshot,
      request.cause,
      request.now.getTime()
    ),
  });
};

// A removed host comes off their meetings still to come, which are then refilled or flagged.
// Called with the event's assignment locks held and the event read behind them.
export const removeLockedMember = async (
  tx: Database,
  request: Repairing & {
    callerId: string;
    event: Event | undefined;
    eventId: string;
    memberId: string;
  }
): Promise<void> => {
  await removeMember(tx, request);

  const meetingIds = await listUpcomingHostedIds(
    tx,
    request.memberId,
    request.now
  );

  await removeHostFromMeetings(tx, request.memberId, meetingIds);

  if (meetingIds.length === 0) {
    return;
  }

  const event = orNotFound(request.event);

  await repairAll(tx, {
    ...request,
    event,
    meetingIds,
    snapshot: await loadSnapshot(tx, event.id, event),
    syncIds: meetingIds,
  });
};

export const removeMemberWithRepairs = async (
  db: Database,
  request: Repairing & {
    callerId: string;
    eventId: string;
    memberId: string;
  }
): Promise<void> => {
  await db.transaction(async (tx) => {
    const [, event] = await Promise.all([
      lockForAssignment(tx, request.eventId),
      findEvent(tx, request.eventId),
    ]);

    await removeLockedMember(tx, { ...request, event });
  });
};

export const setBlocksWithRepairs = async (
  db: Database,
  request: Repairing & { blocks: TimeRange[]; eventId: string; owner: Owner }
): Promise<BlockView[]> =>
  await db.transaction(async (tx) => {
    const [, event] = await Promise.all([
      lockForAssignment(tx, request.eventId),
      findEvent(tx, request.eventId),
    ]);
    const blocks = await setBlocks(tx, request);

    await repairCause(tx, {
      ...request,
      event: orNotFound(event),
      cause: request.owner,
    });

    return blocks;
  });

export const setMemberTeamsWithRepairs = async (
  db: Database,
  request: Repairing & {
    allTeams: boolean;
    eventId: string;
    memberId: string;
    teamIds: string[];
  }
): Promise<MemberView> =>
  await db.transaction(async (tx) => {
    const [, event] = await Promise.all([
      lockForAssignment(tx, request.eventId),
      findEvent(tx, request.eventId),
    ]);
    const member = await setMemberTeams(tx, request);

    await repairCause(tx, {
      ...request,
      event: orNotFound(event),
      cause: { memberId: member.id },
    });

    return member;
  });

// Only a rise in the hosts each team needs can break meetings.
export const updateEventWithRepairs = async (
  db: Database,
  request: Repairing & { eventId: string; settings: EventSettings }
): Promise<Event> =>
  await db.transaction(async (tx) => {
    // updateEvent opens a savepoint, so it is not sent alongside the reads.
    const [, previous] = await Promise.all([
      lockForAssignment(tx, request.eventId),
      findEventOrThrow(tx, request.eventId),
    ]);
    const updated = await updateEvent(tx, request.eventId, request.settings);

    if (updated.hostsPerTeam > previous.hostsPerTeam) {
      await repairCause(tx, {
        ...request,
        event: updated,
        cause: { teamsShort: true },
      });
    }

    return updated;
  });
