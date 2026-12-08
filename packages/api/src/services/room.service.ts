import type { Database } from "@bmc/db";
import type { Room } from "@bmc/db/schema/room";
import { room } from "@bmc/db/schema/room";
import { MeetingStatus } from "@bmc/models/meeting";
import { and, eq } from "drizzle-orm";

import { isUniqueViolation, moduleError } from "../lib/errors";
import { lockEvent } from "./event.service";

const MODULE = "room";

export type RoomView = Pick<Room, "id" | "eventId" | "name">;

const viewColumns = { id: room.id, eventId: room.eventId, name: room.name };

const roomNotFound = () => moduleError(MODULE, "NOT_FOUND", "Room not found");

const duplicateName = () =>
  moduleError(
    MODULE,
    "CONFLICT",
    "This event already has a room with that name"
  );

export const listRooms = async (
  db: Database,
  eventId: string
): Promise<RoomView[]> =>
  await db.query.room.findMany({
    where: { eventId },
    columns: { id: true, eventId: true, name: true },
    orderBy: { createdAt: "asc", id: "asc" },
  });

export const createRoom = async (
  db: Database,
  created: { eventId: string; name: string }
): Promise<RoomView> => {
  const [row] = await db
    .insert(room)
    .values(created)
    .onConflictDoNothing({ target: [room.eventId, room.name] })
    .returning(viewColumns);

  if (!row) {
    throw duplicateName();
  }

  return row;
};

export const updateRoom = async (
  db: Database,
  change: { eventId: string; name: string; roomId: string }
): Promise<RoomView> => {
  try {
    const [row] = await db
      .update(room)
      .set({ name: change.name })
      .where(and(eq(room.id, change.roomId), eq(room.eventId, change.eventId)))
      .returning(viewColumns);

    if (!row) {
      throw roomNotFound();
    }

    return row;
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw duplicateName();
    }

    throw error;
  }
};

export const deleteRoom = async (
  db: Database,
  removal: { eventId: string; roomId: string }
): Promise<void> => {
  await db.transaction(async (tx) => {
    // The lock stops a meeting being placed in the room between the check and the delete.
    await lockEvent(tx, removal.eventId);

    const found = await tx.query.room.findFirst({
      where: { id: removal.roomId, eventId: removal.eventId },
      columns: { id: true },
    });

    if (!found) {
      throw roomNotFound();
    }

    // Cancelled meetings just lose the room; any other meeting would silently have none.
    const inUse = await tx.query.meeting.findFirst({
      where: { roomId: found.id, status: { ne: MeetingStatus.Cancelled } },
      columns: { id: true },
    });

    if (inUse) {
      throw moduleError(MODULE, "CONFLICT", "This room has meetings");
    }

    await tx.delete(room).where(eq(room.id, found.id));
  });
};
