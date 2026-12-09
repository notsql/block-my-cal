import type { Database } from "@bmc/db";
import type { Event } from "@bmc/db/schema/event";
import type { BlockView, Owner } from "@bmc/models/availability-block";
import type { EventSettings } from "@bmc/models/event";
import type { MemberView } from "@bmc/models/event-member";
import { MeetingStatus } from "@bmc/models/meeting";

import type { Email } from "../emails/email";
import type { TimeRange } from "../lib/time";
import type { RepairCause } from "../scheduling/repair";
import { affectedMeetings, repairMeetings } from "../scheduling/repair";
import type { Snapshot } from "../scheduling/types";
import { setBlocks } from "./availability-block.service";
import { eventNotFound, findEvent, updateEvent } from "./event.service";
import { removeMember, setMemberTeams } from "./event-member.service";
import { enqueueEmails } from "./job.service";
import {
  addMeetingHosts,
  flagMeetings,
  listMeetings,
  listUpcomingHostedIds,
  removeHostFromMeetings,
  removeMeetingHosts,
  updateMeeting,
} from "./meeting.service";
import {
  hostIdsOf,
  panelChangeEmails,
  userIdsOf,
} from "./meeting-edit.service";
import { loadSnapshot, lockForAssignment } from "./scheduling.service";

// Step 6, run after a change that can break meetings still to come. Only the meetings the
// change broke are repaired, so meetings arranged by hand elsewhere are left as they are.
// Each change runs in the same transaction as its repairs, under the assignment locks.

interface Repairing {
  now: Date;
  replyTo: string;
}

const findEventOrThrow = async (
  db: Database,
  eventId: string
): Promise<Event> => {
  const found = await findEvent(db, eventId);

  if (!found) {
    throw eventNotFound();
  }

  return found;
};

// Repairs the meetings, earliest first. One that cannot be repaired, or needs a change while
// auto-reassign is off, is flagged for attention. Sent meetings whose panel changed are
// announced.
const repairAll = async (
  db: Database,
  request: Repairing & {
    eventId: string;
    meetingIds: string[];
    snapshot: Snapshot;
  }
): Promise<void> => {
  if (request.meetingIds.length === 0) {
    return;
  }

  const event = await findEventOrThrow(db, request.eventId);
  const before = new Map(
    (
      await listMeetings(db, request.eventId, {
        meetingIds: request.meetingIds,
      })
    ).map((found) => [found.id, found])
  );
  const results = repairMeetings(
    request.snapshot,
    request.meetingIds,
    request.now.getTime()
  );

  await flagMeetings(
    db,
    results.flatMap(({ meetingId, repair }) => (repair ? [] : [meetingId]))
  );

  const emails = await Promise.all(
    results.map(async ({ meetingId, repair }): Promise<Email[]> => {
      const found = before.get(meetingId);

      if (!(repair && found)) {
        return [];
      }

      const current = hostIdsOf(found);
      const added = repair.hostIds.filter((id) => !current.includes(id));
      const removed = current.filter((id) => !repair.hostIds.includes(id));

      await removeMeetingHosts(db, meetingId, removed);
      await addMeetingHosts(db, meetingId, {
        startsAt: found.startsAt,
        endsAt: found.endsAt,
        hosts: userIdsOf(request.snapshot, added),
      });
      await updateMeeting(db, meetingId, {
        startsAt: found.startsAt,
        endsAt: found.endsAt,
        roomId: repair.roomId,
        needsAttention: false,
      });

      if (!repair.changed || found.status !== MeetingStatus.Sent) {
        return [];
      }

      const [updated] = await listMeetings(db, request.eventId, {
        meetingIds: [meetingId],
      });

      if (!updated) {
        return [];
      }

      return panelChangeEmails(
        { event, found, snapshot: request.snapshot },
        updated,
        { added, removed, replyTo: request.replyTo }
      );
    })
  );

  await enqueueEmails(db, emails.flat());
};

const repairCause = async (
  db: Database,
  request: Repairing & { cause: RepairCause; eventId: string }
): Promise<void> => {
  const snapshot = await loadSnapshot(db, request.eventId);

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
export const removeMemberWithRepairs = async (
  db: Database,
  request: Repairing & { eventId: string; memberId: string }
): Promise<void> => {
  await db.transaction(async (tx) => {
    await lockForAssignment(tx, request.eventId);
    await removeMember(tx, request);

    const meetingIds = await listUpcomingHostedIds(
      tx,
      request.memberId,
      request.now
    );

    await removeHostFromMeetings(tx, request.memberId, meetingIds);
    await repairAll(tx, {
      ...request,
      meetingIds,
      snapshot: await loadSnapshot(tx, request.eventId),
    });
  });
};

export const setBlocksWithRepairs = async (
  db: Database,
  request: Repairing & { blocks: TimeRange[]; eventId: string; owner: Owner }
): Promise<BlockView[]> =>
  await db.transaction(async (tx) => {
    await lockForAssignment(tx, request.eventId);

    const blocks = await setBlocks(tx, request);

    await repairCause(tx, { ...request, cause: request.owner });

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
    await lockForAssignment(tx, request.eventId);

    const member = await setMemberTeams(tx, request);

    await repairCause(tx, { ...request, cause: { memberId: member.id } });

    return member;
  });

// Only a rise in the hosts each team needs can break meetings.
export const updateEventWithRepairs = async (
  db: Database,
  request: Repairing & { eventId: string; settings: EventSettings }
): Promise<Event> =>
  await db.transaction(async (tx) => {
    await lockForAssignment(tx, request.eventId);

    const previous = await findEventOrThrow(tx, request.eventId);
    const updated = await updateEvent(tx, request.eventId, request.settings);

    if (updated.hostsPerTeam > previous.hostsPerTeam) {
      await repairCause(tx, { ...request, cause: { teamsShort: true } });
    }

    return updated;
  });
