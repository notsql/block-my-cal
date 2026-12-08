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
  insertTeam,
} from "../helpers/db";

describe("team controller", () => {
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

  describe("create", () => {
    it("lets a host create a team, trimming the name", async () => {
      const created = await call(
        appRouter.team.create,
        { eventId, name: " Tech ", panelMin: 1, panelMax: 2 },
        { context: contextFor(db, alice) }
      );

      expect(created).toMatchObject({ eventId, name: "Tech" });
    });

    it.each([
      ["an empty name", { name: " " }],
      ["a name over 100 characters", { name: "x".repeat(101) }],
      ["a panel minimum under 1", { panelMin: 0 }],
      ["a panel maximum under the minimum", { panelMin: 3, panelMax: 2 }],
      ["a panel size that is not whole", { panelMax: 1.5 }],
    ])("rejects %s", async (_case, change) => {
      await expect(
        call(
          appRouter.team.create,
          { eventId, name: "Tech", panelMin: 1, panelMax: 2, ...change },
          { context: contextFor(db, alice) }
        )
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });
  });

  describe("update", () => {
    it("rejects an ID of another kind", async () => {
      await expect(
        call(
          appRouter.team.update,
          {
            eventId,
            teamId: newId("mbr"),
            name: "Tech",
            panelMin: 1,
            panelMax: 2,
          },
          { context: contextFor(db, alice) }
        )
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });
  });

  describe("delete", () => {
    it("deletes a team", async () => {
      const tech = await insertTeam(db, eventId, "Tech");

      await call(
        appRouter.team.delete,
        { eventId, teamId: tech.id },
        { context: contextFor(db, alice) }
      );

      const teams = await call(
        appRouter.team.list,
        { eventId },
        { context: contextFor(db, alice) }
      );

      expect(teams).toEqual([]);
    });
  });

  describe("list", () => {
    it("hides the event from someone who is not a member", async () => {
      const bob = await createUser(db, "bob");

      await expect(
        call(appRouter.team.list, { eventId }, { context: contextFor(db, bob) })
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });
});
