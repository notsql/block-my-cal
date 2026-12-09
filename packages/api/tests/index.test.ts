import type { Database } from "@bmc/db";
import { newId } from "@bmc/db/lib/id";
import { call } from "@orpc/server";
import { beforeEach, describe, expect, it } from "vitest";
import { z } from "zod";

import { eventProcedure, organiserProcedure } from "../src/index";
import { idSchema } from "../src/lib/id";
import type { TestUser } from "./helpers/db";
import {
  contextFor,
  createTestDb,
  createUser,
  insertEvent,
  insertMember,
} from "./helpers/db";

const input = z.object({ eventId: idSchema("evt") });

const memberRole = eventProcedure
  .input(input)
  .handler(({ context }) => context.member.role);

const eventName = eventProcedure
  .input(input)
  .handler(({ context }) => context.event.name);

const organiserOnly = organiserProcedure
  .input(input)
  .handler(({ context }) => context.member.id);

describe("procedure middlewares", () => {
  let db: Database;
  let alice: TestUser;
  let eventId: string;

  beforeEach(async () => {
    db = await createTestDb();
    alice = await createUser(db, "alice");
    eventId = (await insertEvent(db)).id;
  });

  describe("eventProcedure", () => {
    it("rejects a caller who is not signed in", async () => {
      await expect(
        call(memberRole, { eventId }, { context: contextFor(db, null) })
      ).rejects.toMatchObject({
        code: "UNAUTHORIZED",
        message: "[auth] Sign in required",
      });
    });

    it("hides an event that does not exist", async () => {
      await expect(
        call(
          memberRole,
          { eventId: newId("evt") },
          { context: contextFor(db, alice) }
        )
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });

    it("hides an event from someone who is not a member", async () => {
      await expect(
        call(memberRole, { eventId }, { context: contextFor(db, alice) })
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });

    it("gives a non-member the same message as an unknown event", async () => {
      const notMember = call(
        memberRole,
        { eventId },
        { context: contextFor(db, alice) }
      );
      const unknown = call(
        memberRole,
        { eventId: newId("evt") },
        { context: contextFor(db, alice) }
      );

      await expect(notMember).rejects.toMatchObject({
        message: "[event] Event not found",
      });
      await expect(unknown).rejects.toMatchObject({
        message: "[event] Event not found",
      });
    });

    it.each(["invited", "removed"] as const)(
      "hides an event from a member who is %s",
      async (status) => {
        await insertMember(db, { eventId, user: alice, role: "host", status });

        await expect(
          call(memberRole, { eventId }, { context: contextFor(db, alice) })
        ).rejects.toMatchObject({ code: "NOT_FOUND" });
      }
    );

    it("lets an active host through with their member row", async () => {
      await insertMember(db, {
        eventId,
        user: alice,
        role: "host",
        status: "active",
      });

      const role = await call(
        memberRole,
        { eventId },
        { context: contextFor(db, alice) }
      );

      expect(role).toBe("host");
    });

    it("loads the event with the member", async () => {
      await insertMember(db, {
        eventId,
        user: alice,
        role: "host",
        status: "active",
      });

      const name = await call(
        eventName,
        { eventId },
        { context: contextFor(db, alice) }
      );

      expect(name).toBe("Committee interviews");
    });
  });

  describe("organiserProcedure", () => {
    it("forbids an active host", async () => {
      await insertMember(db, {
        eventId,
        user: alice,
        role: "host",
        status: "active",
      });

      await expect(
        call(organiserOnly, { eventId }, { context: contextFor(db, alice) })
      ).rejects.toMatchObject({
        code: "FORBIDDEN",
        message: "[event] Only organisers can do this",
      });
    });

    it("lets an active organiser through", async () => {
      const member = await insertMember(db, {
        eventId,
        user: alice,
        role: "organiser",
        status: "active",
      });

      const memberId = await call(
        organiserOnly,
        { eventId },
        { context: contextFor(db, alice) }
      );

      expect(memberId).toBe(member.id);
    });
  });
});
