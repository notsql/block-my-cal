import type { Database } from "@bmc/db";
import { room } from "@bmc/db/schema/room";
import type { RoomView } from "@bmc/models/room";
import { and, eq } from "drizzle-orm";

import { isUniqueViolation, moduleError } from "../lib/errors";
import { lockEvent } from "./event.service";
import { roomHasLiveMeetings } from "./meeting.service";

const MODULE = "room";

const viewColumns = { id: room.id, eventId: room.eventId, name: room.name };

export const listRooms = async (
  db: Database,
  eventId: string
): Promise<RoomView[]> =>
  await db.query.room.findMany({
    where: { eventId },
    columns: { id: true, eventId: true, name: true },
    orderBy: { createdAt: "asc", id: "asc" },
  });

export const findRoom = async (
  db: Database,
  eventId: string,
  roomId: string
): Promise<{ id: string } | undefined> =>
  await db.query.room.findFirst({
    where: { id: roomId, eventId },
    columns: { id: true },
  });

// Undefined when the event already has a room with that name.
export const insertRoom = async (
  db: Database,
  values: { eventId: string; name: string }
): Promise<RoomView | undefined> => {
  const [row] = await db
    .insert(room)
    .values(values)
    .onConflictDoNothing({ target: [room.eventId, room.name] })
    .returning(viewColumns);

  return row;
};

// Throws a unique violation when the event already has a room with that name.
export const renameRoom = async (
  db: Database,
  change: { eventId: string; name: string; roomId: string }
): Promise<RoomView | undefined> => {
  const [row] = await db
    .update(room)
    .set({ name: change.name })
    .where(and(eq(room.id, change.roomId), eq(room.eventId, change.eventId)))
    .returning(viewColumns);

  return row;
};

export const deleteRoomRow = async (
  db: Database,
  roomId: string
): Promise<void> => {
  await db.delete(room).where(eq(room.id, roomId));
};

// The event's rooms with their availability, for the engine.
export const listRoomsWithBlocks = async (db: Database, eventId: string) =>
  await db.query.room.findMany({
    where: { eventId },
    columns: { id: true },
    orderBy: { id: "asc" },
    with: {
      blocks: {
        columns: { startsAt: true, endsAt: true },
        orderBy: { startsAt: "asc" },
      },
    },
  });

const roomNotFound = () => moduleError(MODULE, "NOT_FOUND", "Room not found");

const duplicateName = () =>
  moduleError(
    MODULE,
    "CONFLICT",
    "This event already has a room with that name"
  );

export const createRoom = async (
  db: Database,
  created: { eventId: string; name: string }
): Promise<RoomView> => {
  const row = await insertRoom(db, created);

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
    const row = await renameRoom(db, change);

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
    // The lock stops a meeting being placed in the room between the check and the delete. The
    // reads are sent behind it on the same connection, so they run once it is held.
    const [, found, hasMeetings] = await Promise.all([
      lockEvent(tx, removal.eventId),
      findRoom(tx, removal.eventId, removal.roomId),
      roomHasLiveMeetings(tx, removal.roomId),
    ]);

    if (!found) {
      throw roomNotFound();
    }

    if (hasMeetings) {
      throw moduleError(MODULE, "CONFLICT", "This room has meetings");
    }

    await deleteRoomRow(tx, found.id);
  });
};
