import type { Database } from "@bmc/db";
import { newId } from "@bmc/db/lib/id";
import { meeting } from "@bmc/db/schema/meeting";
import { memberAvailability } from "@bmc/db/schema/member-availability";
import { beforeEach, describe, expect, it } from "vitest";

import {
  createRoom,
  deleteRoom,
  listRooms,
  updateRoom,
} from "../../src/services/room.service";
import { createTestDb, insertEvent } from "../helpers/db";

describe("room service", () => {
  let db: Database;
  let eventId: string;

  const addRoom = async (name: string, onEvent = eventId) =>
    await createRoom(db, { eventId: onEvent, name });

  const addMeeting = async (
    roomId: string,
    status: "draft" | "sent" | "cancelled"
  ) => {
    const [row] = await db
      .insert(meeting)
      .values({
        eventId,
        startsAt: new Date("2027-01-11T02:00:00Z"),
        endsAt: new Date("2027-01-11T02:30:00Z"),
        format: "in_person",
        roomId,
        teamSetKey: "none",
        status,
      })
      .returning();

    return row;
  };

  beforeEach(async () => {
    db = await createTestDb();
    eventId = (await insertEvent(db)).id;
  });

  describe("createRoom", () => {
    it("adds a room to the event", async () => {
      const created = await createRoom(db, { eventId, name: "Room A" });

      expect(created).toEqual({ id: created.id, eventId, name: "Room A" });
    });

    it("refuses a name the event already uses", async () => {
      await addRoom("Room A");

      await expect(
        createRoom(db, { eventId, name: "Room A" })
      ).rejects.toMatchObject({
        code: "CONFLICT",
        message: "[room] This event already has a room with that name",
      });
    });

    it("allows the same name on another event", async () => {
      const other = await insertEvent(db);
      await addRoom("Room A", other.id);

      const created = await createRoom(db, { eventId, name: "Room A" });

      expect(created.name).toBe("Room A");
    });
  });

  describe("listRooms", () => {
    it("lists the event's rooms, oldest first", async () => {
      await addRoom("Room B");
      await addRoom("Room A");
      const other = await insertEvent(db);
      await addRoom("Elsewhere", other.id);

      const rooms = await listRooms(db, eventId);

      expect(rooms.map(({ name }) => name)).toEqual(["Room B", "Room A"]);
      expect(rooms[0]).not.toHaveProperty("createdAt");
    });
  });

  describe("updateRoom", () => {
    it("renames the room", async () => {
      const roomA = await addRoom("Room A");

      const updated = await updateRoom(db, {
        eventId,
        roomId: roomA.id,
        name: "Hall",
      });

      expect(updated).toEqual({ id: roomA.id, eventId, name: "Hall" });
    });

    it("refuses a name another room uses", async () => {
      await addRoom("Room A");
      const roomB = await addRoom("Room B");

      await expect(
        updateRoom(db, { eventId, roomId: roomB.id, name: "Room A" })
      ).rejects.toMatchObject({
        code: "CONFLICT",
        message: "[room] This event already has a room with that name",
      });
    });

    it("hides a room of another event", async () => {
      const other = await insertEvent(db);
      const foreign = await addRoom("Elsewhere", other.id);

      await expect(
        updateRoom(db, { eventId, roomId: foreign.id, name: "Mine" })
      ).rejects.toMatchObject({
        code: "NOT_FOUND",
        message: "[room] Room not found",
      });
    });
  });

  describe("deleteRoom", () => {
    it("removes the room and its availability", async () => {
      const roomA = await addRoom("Room A");
      await db.insert(memberAvailability).values({
        eventId,
        roomId: roomA.id,
        startsAt: new Date("2027-01-11T01:00:00Z"),
        endsAt: new Date("2027-01-11T05:00:00Z"),
      });

      await deleteRoom(db, { eventId, roomId: roomA.id });

      expect(await listRooms(db, eventId)).toEqual([]);
      expect(await db.query.memberAvailability.findMany()).toEqual([]);
    });

    it.each(["draft", "sent"] as const)(
      "refuses a room a %s meeting uses",
      async (status) => {
        const roomA = await addRoom("Room A");
        await addMeeting(roomA.id, status);

        await expect(
          deleteRoom(db, { eventId, roomId: roomA.id })
        ).rejects.toMatchObject({
          code: "CONFLICT",
          message: "[room] This room has meetings",
        });
      }
    );

    it("deletes a room only cancelled meetings used", async () => {
      const roomA = await addRoom("Room A");
      const cancelled = await addMeeting(roomA.id, "cancelled");

      await deleteRoom(db, { eventId, roomId: roomA.id });

      const row = await db.query.meeting.findFirst({
        where: { id: cancelled?.id },
      });

      expect(row?.roomId).toBeNull();
    });

    it("hides an unknown room", async () => {
      await expect(
        deleteRoom(db, { eventId, roomId: newId("room") })
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });
});
