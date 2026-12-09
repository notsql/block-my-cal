import type { Database } from "@bmc/db";

import type { Range, Snapshot } from "../scheduling/types";
import { eventNotFound, findEngineEvent, lockEvent } from "./event.service";
import {
  listSchedulableMembers,
  lockActiveHosts,
} from "./event-member.service";
import { listBusyElsewhere, listLiveMeetings } from "./meeting.service";
import { listRoomsWithBlocks } from "./room.service";
import { listTeams } from "./team.service";

const toRange = (row: { endsAt: Date; startsAt: Date }): Range => ({
  startsAt: row.startsAt.getTime(),
  endsAt: row.endsAt.getTime(),
});

// Locks the event, then every active host's user. Hosts are locked before the engine picks
// any, so their bookings in other events cannot change between loading the snapshot and
// committing. Rooms belong to one event, so the event lock covers them.
export const lockForAssignment = async (
  db: Database,
  eventId: string
): Promise<void> => {
  await lockEvent(db, eventId);
  await lockActiveHosts(db, eventId);
};

const loadBusy = async (
  db: Database,
  eventId: string,
  userIds: string[]
): Promise<Snapshot["busy"]> => {
  const busy: Snapshot["busy"] = {};

  for (const row of await listBusyElsewhere(db, eventId, userIds)) {
    const ranges = busy[row.userId] ?? [];
    ranges.push(toRange(row));
    busy[row.userId] = ranges;
  }

  return busy;
};

// Everything the engine needs about one event. Call it after lockForAssignment, inside the
// same transaction, so the snapshot cannot go stale before the result is written.
export const loadSnapshot = async (
  db: Database,
  eventId: string
): Promise<Snapshot> => {
  const event = await findEngineEvent(db, eventId);

  if (!event) {
    throw eventNotFound();
  }

  const [teams, members, rooms, meetings] = await Promise.all([
    listTeams(db, eventId),
    listSchedulableMembers(db, eventId),
    listRoomsWithBlocks(db, eventId),
    listLiveMeetings(db, eventId),
  ]);
  const userIds = members.flatMap(({ userId }) => (userId ? [userId] : []));

  return {
    event,
    teams: teams.map(({ id }) => ({ id })),
    members: members.map((member) => ({
      ...member,
      blocks: member.blocks.map(toRange),
    })),
    rooms: rooms.map(({ id, blocks }) => ({ id, blocks: blocks.map(toRange) })),
    meetings: meetings.map((found) => ({
      ...found,
      ...toRange(found),
      hosts: found.hosts.map(({ memberId, createdAt }) => ({
        memberId,
        assignedAt: createdAt.getTime(),
      })),
    })),
    busy: await loadBusy(db, eventId, userIds),
  };
};
