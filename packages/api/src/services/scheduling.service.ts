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

// The locks below for several events at once: every event in ID order, then every host. Going
// event by event would take a host before the next event, and so could deadlock.
export const lockEventsForAssignment = async (
  db: Database,
  eventIds: string[]
): Promise<void> => {
  if (eventIds.length === 0) {
    return;
  }

  const inOrder = eventIds.toSorted();

  await Promise.all([
    ...inOrder.map((eventId) => lockEvent(db, eventId)),
    lockActiveHosts(db, inOrder),
  ]);
};

// Locks the event, then every active host's user. Hosts are locked before the engine picks
// any, so their bookings in other events cannot change between loading the snapshot and
// committing. Rooms belong to one event, so the event lock covers them. Both are sent in one
// round trip; a transaction runs them in the order they are issued, so the event lock is
// still held before the host list is read.
export const lockForAssignment = async (
  db: Database,
  eventId: string
): Promise<void> => {
  await lockEventsForAssignment(db, [eventId]);
};

const groupBusy = (
  rows: { endsAt: Date; startsAt: Date; userId: string }[]
): Snapshot["busy"] => {
  const busy: Snapshot["busy"] = {};

  for (const row of rows) {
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
  // One round trip: the busy times find the event's hosts themselves.
  const [event, teams, members, rooms, meetings, busy] = await Promise.all([
    known ?? findEngineEventOrThrow(db, eventId),
    listTeams(db, eventId),
    listSchedulableMembers(db, eventId),
    listRoomsWithBlocks(db, eventId),
    listLiveMeetings(db, eventId),
    listBusyElsewhere(db, eventId, new Date()),
  ]);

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
    busy: groupBusy(busy),
  };
};
