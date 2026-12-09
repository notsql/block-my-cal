import type { Database } from "@bmc/db";
import type { AvailabilityBlock } from "@bmc/db/schema/availability-block";
import { availabilityBlock } from "@bmc/db/schema/availability-block";
import { MemberStatus } from "@bmc/models/event-member";
import { and, eq } from "drizzle-orm";

import { moduleError } from "../lib/errors";
import type { TimeRange } from "../lib/time";
import { mergeRanges } from "../lib/time";
import { eventNotFound, lockEvent } from "./event.service";

const MODULE = "availabilityBlock";

export type Owner = { memberId: string } | { roomId: string };

export type BlockView = Pick<AvailabilityBlock, "id" | "startsAt" | "endsAt">;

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

// Invited members count: organisers often fill in a host's grid before the host accepts.
const assertOwnerOnEvent = async (
  db: Database,
  eventId: string,
  owner: Owner
): Promise<void> => {
  if ("memberId" in owner) {
    const member = await db.query.eventMember.findFirst({
      where: {
        id: owner.memberId,
        eventId,
        status: { ne: MemberStatus.Removed },
      },
      columns: { id: true },
    });

    if (!member) {
      throw moduleError(MODULE, "NOT_FOUND", "Member not found");
    }

    return;
  }

  const room = await db.query.room.findFirst({
    where: { id: owner.roomId, eventId },
    columns: { id: true },
  });

  if (!room) {
    throw moduleError(MODULE, "NOT_FOUND", "Room not found");
  }
};

// The event's dates are whole days in its own time zone, which Postgres converts to instants;
// with no end date there is no upper limit.
const assertWithinEventDates = async (
  db: Database,
  eventId: string,
  span: TimeRange
): Promise<void> => {
  const startsAt = span.startsAt.toISOString();
  const endsAt = span.endsAt.toISOString();
  const found = await db.query.event.findFirst({
    where: { id: eventId },
    columns: {},
    extras: {
      within: (t, { sql }) =>
        sql<boolean>`(${t.startsOn}::timestamp at time zone ${t.timeZone}) <= ${startsAt}::timestamptz
          and (${t.endsOn} is null or ((${t.endsOn} + 1)::timestamp at time zone ${t.timeZone}) >= ${endsAt}::timestamptz)`,
    },
  });

  if (!found) {
    throw eventNotFound();
  }

  if (!found.within) {
    throw moduleError(
      MODULE,
      "BAD_REQUEST",
      "Availability must fall within the event's dates"
    );
  }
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

    await tx
      .delete(availabilityBlock)
      .where(
        and(
          eq(availabilityBlock.eventId, change.eventId),
          ownerCondition(change.owner)
        )
      );

    if (merged.length === 0) {
      return [];
    }

    return await tx
      .insert(availabilityBlock)
      .values(
        merged.map((block) => ({
          ...block,
          ...ownerColumns(change.owner),
          eventId: change.eventId,
        }))
      )
      .returning(viewColumns);
  });
