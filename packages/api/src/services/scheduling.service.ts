import type { Database } from "@bmc/db";

import type { EngineEvent, Range, Snapshot } from "../scheduling/types";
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
// committing. Rooms belong to one event, so the event lock covers them. Both are sent in one
// round trip; a transaction runs them in the order they are issued, so the event lock is
// still held before the host list is read.
export const lockForAssignment = async (
  db: Database,
  eventId: string
): Promise<void> => {
  await Promise.all([lockEvent(db, eventId), lockActiveHosts(db, eventId)]);
};

// The engine only weighs times from now on, and the event's own meetings, which can be
// earlier; busy time that ended before both can never clash.
const loadBusy = async (
  db: Database,
  eventId: string,
  userIds: string[],
  from: Date
): Promise<Snapshot["busy"]> => {
  const busy: Snapshot["busy"] = {};

  for (const row of await listBusyElsewhere(db, eventId, userIds, from)) {
    const ranges = busy[row.userId] ?? [];
    ranges.push(toRange(row));
    busy[row.userId] = ranges;
  }

  return busy;
};

const findEngineEventOrThrow = async (
  db: Database,
  eventId: string
): Promise<EngineEvent> => {
  const found = await findEngineEvent(db, eventId);

  if (!found) {
    throw eventNotFound();
  }

  return found;
};

// Everything the engine needs about one event. Call it after lockForAssignment, inside the
// same transaction, so the snapshot cannot go stale before the result is written. A caller
// that has already read the event passes it in, saving a read.
export const loadSnapshot = async (
  db: Database,
  eventId: string,
  known?: EngineEvent
): Promise<Snapshot> => {
  const [event, teams, members, rooms, meetings] = await Promise.all([
    known ?? findEngineEventOrThrow(db, eventId),
    listTeams(db, eventId),
    listSchedulableMembers(db, eventId),
    listRoomsWithBlocks(db, eventId),
    listLiveMeetings(db, eventId),
  ]);
  const userIds = members.flatMap(({ userId }) => (userId ? [userId] : []));
  const now = new Date();
  const earliest = meetings[0]?.startsAt;
  const from = earliest && earliest < now ? earliest : now;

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
    busy: await loadBusy(db, eventId, userIds, from),
  };
};
