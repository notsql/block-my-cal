import type { Database } from "@bmc/db";
import { newId } from "@bmc/db/lib/id";
import { call } from "@orpc/server";
import { beforeEach, describe, expect, it } from "vitest";

import { appRouter } from "../../src/router";
import type { TestUser } from "../helpers/db";
import {
  contextFor,
  createTestDb,
  createUser,
  insertEvent,
  insertMember,
} from "../helpers/db";

describe("room controller", () => {
  let db: Database;
  let alice: TestUser;
  let eventId: string;

  beforeEach(async () => {
    db = await createTestDb();
    alice = await createUser(db, "alice");
    eventId = (await insertEvent(db)).id;
    await insertMember(db, {
      eventId,
      user: alice,
      role: "organiser",
      status: "active",
    });
  });

  describe("create", () => {
    it("lets an organiser create a room, trimming the name", async () => {
      const created = await call(
        appRouter.room.create,
        { eventId, name: " Room A " },
        { context: contextFor(db, alice) }
      );

      expect(created).toMatchObject({ eventId, name: "Room A" });
    });

    it.each([
      ["an empty name", " "],
      ["a name over 100 characters", "x".repeat(101)],
    ])("rejects %s", async (_case, name) => {
      await expect(
        call(
          appRouter.room.create,
          { eventId, name },
          { context: contextFor(db, alice) }
        )
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });
  });

  describe("update", () => {
    it("rejects an ID of another kind", async () => {
      await expect(
        call(
          appRouter.room.update,
          { eventId, roomId: newId("team"), name: "Hall" },
          { context: contextFor(db, alice) }
        )
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });
  });

  describe("delete", () => {
    it("deletes a room", async () => {
      const created = await call(
        appRouter.room.create,
        { eventId, name: "Room A" },
        { context: contextFor(db, alice) }
      );

      await call(
        appRouter.room.delete,
        { eventId, roomId: created.id },
        { context: contextFor(db, alice) }
      );

      const rooms = await call(
        appRouter.room.list,
        { eventId },
        { context: contextFor(db, alice) }
      );

      expect(rooms).toEqual([]);
    });
  });

  describe("list", () => {
    it("hides the event from someone who is not a member", async () => {
      const bob = await createUser(db, "bob");

      await expect(
        call(appRouter.room.list, { eventId }, { context: contextFor(db, bob) })
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });
});
