import { MemberStatus } from "@bmc/models/event-member";

import { subtract } from "./ranges";
import { indexOf } from "./snapshot-index";
import type {
  EngineEvent,
  EngineMember,
  EngineRoom,
  Range,
  Snapshot,
} from "./types";

const MS_PER_MINUTE = 60_000;
const MINUTES_PER_DAY = 1440;
const MS_PER_DAY = MINUTES_PER_DAY * MS_PER_MINUTE;
const ACTIVE = MemberStatus.Active;

interface LocalDay extends Range {
  // No clock change: it starts at 00:00, and wall time and elapsed time agree.
  isPlain: boolean;
}

export const slotLength = (event: Pick<EngineEvent, "slotMinutes">): number =>
  event.slotMinutes * MS_PER_MINUTE;

export const overlaps = (a: Range, b: Range): boolean =>
  a.startsAt < b.endsAt && b.startsAt < a.endsAt;

export const covers = (blocks: Range[], slot: Range): boolean =>
  blocks.some(
    (block) => block.startsAt <= slot.startsAt && slot.endsAt <= block.endsAt
  );

export const localDate = (
  instant: number,
  timeZone: string
): Temporal.PlainDate =>
  Temporal.Instant.fromEpochMilliseconds(instant)
    .toZonedDateTimeISO(timeZone)
    .toPlainDate();

// A day from its first moment to the next day's.
export const localDay = (
  date: Temporal.PlainDate,
  timeZone: string
): LocalDay => {
  const midnight = date.toZonedDateTime(timeZone);
  const startsAt = midnight.epochMilliseconds;
  const endsAt = date
    .add({ days: 1 })
    .toZonedDateTime(timeZone).epochMilliseconds;
  const isPlain =
    midnight.hour === 0 &&
    midnight.minute === 0 &&
    endsAt - startsAt === MS_PER_DAY;

  return { startsAt, endsAt, isPlain };
};

const remembered = (
  known: Map<string, Range[]>,
  id: string,
  find: () => Range[]
): Range[] => {
  const found = known.get(id);

  if (found) {
    return found;
  }

  const free = find();
  known.set(id, free);

  return free;
};

// A host's availability less their live meetings, in this event or any other. None unless they
// are active.
export const hostFreeTime = (
  snapshot: Snapshot,
  member: EngineMember
): Range[] => {
  const { id, userId } = member;

  if (member.status !== ACTIVE || userId === null) {
    return [];
  }

  const { byHost, hostTimes } = indexOf(snapshot);

  return remembered(hostTimes, id, () =>
    subtract(member.blocks, [
      ...(byHost.get(id) ?? []),
      ...(snapshot.busy[userId] ?? []),
    ])
  );
};

// A room's availability less the live meetings in it.
export const roomFreeTime = (snapshot: Snapshot, room: EngineRoom): Range[] => {
  const { byRoom, roomTimes } = indexOf(snapshot);

  return remembered(roomTimes, room.id, () =>
    subtract(room.blocks, byRoom.get(room.id) ?? [])
  );
};

// The hosts free for the whole slot. `among` narrows the members considered.
export const freeHosts = (
  snapshot: Snapshot,
  slot: Range,
  among: EngineMember[] = snapshot.members
): EngineMember[] =>
  among.filter((member) => covers(hostFreeTime(snapshot, member), slot));
