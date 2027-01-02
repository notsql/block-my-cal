import type { Database } from "@bmc/db";
import { memberAvailability } from "@bmc/db/schema/member-availability";
import type { BlockView, Owner } from "@bmc/models/availability-block";
import type { TimeRange } from "@bmc/models/time-range";
import { and, eq } from "drizzle-orm";
import { moduleError } from "../lib/errors";
import { mergeRanges } from "../lib/time";
import { eventNotFound, isWithinEventDates, lockEvent } from "./event.service";
import { findCurrentMember } from "./event-member.service";
import { findRoom } from "./room.service";

const MODULE = "availabilityBlock";

const viewColumns = {
  id: memberAvailability.id,
  startsAt: memberAvailability.startsAt,
  endsAt: memberAvailability.endsAt,
};

const ownerColumns = (
  owner: Owner
): { memberId: string; roomId: null } | { memberId: null; roomId: string } => {
  if ("memberId" in owner) {
    return { memberId: owner.memberId, roomId: null };
  }

  return { memberId: null, roomId: owner.roomId };
};

const ownerFilter = (owner: Owner) => {
  if ("memberId" in owner) {
    return { memberId: owner.memberId };
  }

  return { roomId: owner.roomId };
};

const ownerCondition = (owner: Owner) => {
  if ("memberId" in owner) {
    return eq(memberAvailability.memberId, owner.memberId);
  }

  return eq(memberAvailability.roomId, owner.roomId);
};

const readBlocks = async (
  db: Database,
  eventId: string,
  owner: Owner
): Promise<BlockView[]> =>
  await db.query.memberAvailability.findMany({
    where: { eventId, ...ownerFilter(owner) },
    columns: { id: true, startsAt: true, endsAt: true },
    orderBy: { startsAt: "asc" },
  });

// Replaces the owner's whole list with the given blocks.
const replaceBlocks = async (
  db: Database,
  eventId: string,
  owner: Owner,
  blocks: TimeRange[]
): Promise<BlockView[]> => {
  const cleared = db
    .delete(memberAvailability)
    .where(and(eq(memberAvailability.eventId, eventId), ownerCondition(owner)));

  if (blocks.length === 0) {
    await cleared;
    return [];
  }

  // Sent together: the insert runs after the delete on the same connection.
  const [, inserted] = await Promise.all([
    cleared,
    db
      .insert(memberAvailability)
      .values(
        blocks.map((block) => ({ ...block, ...ownerColumns(owner), eventId }))
      )
      .returning(viewColumns),
  ]);

  return inserted;
};

// Invited members count: others often fill in their grid before they accept.
const assertOwnerOnEvent = async (
  db: Database,
  eventId: string,
  owner: Owner
): Promise<void> => {
  if ("memberId" in owner) {
    if (!(await findCurrentMember(db, eventId, owner.memberId))) {
      throw moduleError(MODULE, "NOT_FOUND", "Member not found");
    }

    return;
  }

  if (!(await findRoom(db, eventId, owner.roomId))) {
    throw moduleError(MODULE, "NOT_FOUND", "Room not found");
  }
};

const assertWithinEventDates = async (
  db: Database,
  eventId: string,
  span: TimeRange
): Promise<void> => {
  const within = await isWithinEventDates(db, eventId, span);

  if (within === undefined) {
    throw eventNotFound();
  }

  if (!within) {
    throw moduleError(
      MODULE,
      "BAD_REQUEST",
      "Availability must fall within the event's dates"
    );
  }
};

export const listBlocks = async (
  db: Database,
  query: { eventId: string; owner: Owner }
): Promise<BlockView[]> => {
  // Read together: an owner not on the event throws, whatever the blocks read found.
  const [, blocks] = await Promise.all([
    assertOwnerOnEvent(db, query.eventId, query.owner),
    readBlocks(db, query.eventId, query.owner),
  ]);

  return blocks;
};

// Withdrawn availability will also repair existing meetings once the meeting module exists.
export const setBlocks = async (
  db: Database,
  change: { blocks: TimeRange[]; eventId: string; owner: Owner }
): Promise<BlockView[]> =>
  await db.transaction(async (tx) => {
    const merged = mergeRanges(change.blocks);
    const [first] = merged;
    const last = merged.at(-1);

    // The engine reads availability under the same lock, so it never sees half a replacement.
    // The checks are sent behind it on the same connection, so they run once it is held.
    // Merged ranges are sorted and apart, so the first start and last end bound them all.
    await Promise.all([
      lockEvent(tx, change.eventId),
      assertOwnerOnEvent(tx, change.eventId, change.owner),
      first && last
        ? assertWithinEventDates(tx, change.eventId, {
            startsAt: first.startsAt,
            endsAt: last.endsAt,
          })
        : undefined,
    ]);

    return await replaceBlocks(tx, change.eventId, change.owner, merged);
  });
