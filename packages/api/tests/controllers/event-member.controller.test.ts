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
  refusing,
  WEB_URL,
} from "../helpers/db";

describe("eventMember controller", () => {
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
      role: "host",
      status: "active",
    });
  });

  describe("invite", () => {
    it("lets a host invite an organiser, linking to the web app", async () => {
      const invited = await call(
        appRouter.eventMember.invite,
        { eventId, email: " Carol@Example.com ", role: "organiser" },
        { context: contextFor(db, alice) }
      );

      const [sent] = await db.query.job.findMany();

      expect(invited.email).toBe("carol@example.com");
      expect(JSON.stringify(sent?.payload)).toContain(`${WEB_URL}/invite/`);
    });

    it("rejects something that is not an email address", async () => {
      await expect(
        call(
          appRouter.eventMember.invite,
          { eventId, email: "not-an-email", role: "host" },
          { context: contextFor(db, alice) }
        )
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });

    it("is limited by the inviting user", async () => {
      const keys: string[] = [];

      await expect(
        call(
          appRouter.eventMember.invite,
          { eventId, email: "carol@example.com", role: "host" },
          {
            context: contextFor(db, alice, {
              inviteLimits: { byUser: refusing(keys) },
            }),
          }
        )
      ).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
      expect(keys).toEqual([alice.id]);
      expect(await db.query.job.findMany()).toEqual([]);
    });
  });

  describe("resendInvite", () => {
    it("is limited by the inviting user", async () => {
      const keys: string[] = [];

      await expect(
        call(
          appRouter.eventMember.resendInvite,
          { eventId, memberId: newId("mbr") },
          {
            context: contextFor(db, alice, {
              inviteLimits: { byUser: refusing(keys) },
            }),
          }
        )
      ).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
      expect(keys).toEqual([alice.id]);
    });
  });

  describe("setRole", () => {
    it("rejects an ID of another kind", async () => {
      await expect(
        call(
          appRouter.eventMember.setRole,
          { eventId, memberId: newId("team"), role: "host" },
          { context: contextFor(db, alice) }
        )
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });
  });

  describe("remove", () => {
    it("rejects an ID of another kind", async () => {
      await expect(
        call(
          appRouter.eventMember.remove,
          { eventId, memberId: newId("team") },
          { context: contextFor(db, alice) }
        )
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });
  });

  describe("acceptInvite", () => {
    it("needs a signed-in user", async () => {
      await expect(
        call(
          appRouter.eventMember.acceptInvite,
          { token: "x".repeat(43) },
          { context: contextFor(db, null) }
        )
      ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    });
  });

  describe("list", () => {
    it("hides the event from someone who is not a member", async () => {
      const bob = await createUser(db, "bob");

      await expect(
        call(
          appRouter.eventMember.list,
          { eventId },
          { context: contextFor(db, bob) }
        )
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });
});
