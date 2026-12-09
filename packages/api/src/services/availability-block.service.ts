import type { Database } from "@bmc/db";
import { availabilityBlock } from "@bmc/db/schema/availability-block";
import type { BlockView, Owner } from "@bmc/models/availability-block";
import { and, eq } from "drizzle-orm";

import { moduleError } from "../lib/errors";
import type { TimeRange } from "../lib/time";
import { mergeRanges } from "../lib/time";
import { eventNotFound, isWithinEventDates, lockEvent } from "./event.service";
import { findCurrentMember } from "./event-member.service";
import { findRoom } from "./room.service";

const MODULE = "availabilityBlock";

const viewColumns = {
  id: availabilityBlock.id,
  startsAt: availabilityBlock.startsAt,
  endsAt: availabilityBlock.endsAt,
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
    return eq(availabilityBlock.memberId, owner.memberId);
  }

  return eq(availabilityBlock.roomId, owner.roomId);
};

const readBlocks = async (
  db: Database,
  eventId: string,
  owner: Owner
): Promise<BlockView[]> =>
  await db.query.availabilityBlock.findMany({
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
  await db
    .delete(availabilityBlock)
    .where(and(eq(availabilityBlock.eventId, eventId), ownerCondition(owner)));

  if (blocks.length === 0) {
    return [];
  }

  return await db
    .insert(availabilityBlock)
    .values(
      blocks.map((block) => ({ ...block, ...ownerColumns(owner), eventId }))
    )
    .returning(viewColumns);
};

// Invited members count: organisers often fill in a host's grid before the host accepts.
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
  await assertOwnerOnEvent(db, query.eventId, query.owner);

  return await readBlocks(db, query.eventId, query.owner);
};

// Withdrawn availability will also repair existing meetings once the meeting module exists.
export const setBlocks = async (
  db: Database,
  change: { blocks: TimeRange[]; eventId: string; owner: Owner }
): Promise<BlockView[]> =>
  await db.transaction(async (tx) => {
    // The engine reads availability under the same lock, so it never sees half a replacement.
    await lockEvent(tx, change.eventId);

    const merged = mergeRanges(change.blocks);
    const [first] = merged;
    const last = merged.at(-1);

    await assertOwnerOnEvent(tx, change.eventId, change.owner);

    // Merged ranges are sorted and apart, so the first start and last end bound them all.
    if (first && last) {
      await assertWithinEventDates(tx, change.eventId, {
        startsAt: first.startsAt,
        endsAt: last.endsAt,
      });
    }

    return await replaceBlocks(tx, change.eventId, change.owner, merged);
  });
