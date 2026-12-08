import type { Database } from "@bmc/db";
import { newId } from "@bmc/db/lib/id";
import { guest } from "@bmc/db/schema/guest";
import { guestTeam } from "@bmc/db/schema/guest-team";
import { meeting } from "@bmc/db/schema/meeting";
import { meetingTeam } from "@bmc/db/schema/meeting-team";
import { memberTeam } from "@bmc/db/schema/member-team";
import { beforeEach, describe, expect, it } from "vitest";

import {
  createTeam,
  deleteTeam,
  listTeams,
  updateTeam,
} from "../../src/services/team.service";
import type { TestUser } from "../helpers/db";
import {
  createTestDb,
  createUser,
  insertEvent,
  insertMember,
  insertTeam,
} from "../helpers/db";

const panel = { panelMin: 1, panelMax: 2 };

describe("team service", () => {
  let db: Database;
  let alice: TestUser;
  let eventId: string;

  beforeEach(async () => {
    db = await createTestDb();
    alice = await createUser(db, "alice");
    eventId = (await insertEvent(db)).id;
  });

  describe("createTeam", () => {
    it("adds a team to the event", async () => {
      const created = await createTeam(db, { eventId, name: "Tech", ...panel });

      expect(created).toEqual({
        id: created.id,
        eventId,
        name: "Tech",
        panelMin: 1,
        panelMax: 2,
      });
    });

    it("refuses a name the event already uses", async () => {
      await insertTeam(db, eventId, "Tech");

      await expect(
        createTeam(db, { eventId, name: "Tech", ...panel })
      ).rejects.toMatchObject({
        code: "CONFLICT",
        message: "[team] This event already has a team with that name",
      });
    });

    it("allows the same name on another event", async () => {
      const other = await insertEvent(db);
      await insertTeam(db, other.id, "Tech");

      const created = await createTeam(db, { eventId, name: "Tech", ...panel });

      expect(created.name).toBe("Tech");
    });
  });

  describe("listTeams", () => {
    it("lists the event's teams, oldest first", async () => {
      await insertTeam(db, eventId, "Tech");
      await insertTeam(db, eventId, "Design");
      const other = await insertEvent(db);
      await insertTeam(db, other.id, "Elsewhere");

      const teams = await listTeams(db, eventId);

      expect(teams.map(({ name }) => name)).toEqual(["Tech", "Design"]);
      expect(teams[0]).not.toHaveProperty("createdAt");
    });
  });

  describe("updateTeam", () => {
    it("replaces the name and panel size", async () => {
      const tech = await insertTeam(db, eventId, "Tech");

      const updated = await updateTeam(db, {
        eventId,
        teamId: tech.id,
        name: "Engineering",
        panelMin: 2,
        panelMax: 3,
      });

      expect(updated).toEqual({
        id: tech.id,
        eventId,
        name: "Engineering",
        panelMin: 2,
        panelMax: 3,
      });
    });

    it("refuses a name another team uses", async () => {
      await insertTeam(db, eventId, "Tech");
      const design = await insertTeam(db, eventId, "Design");

      await expect(
        updateTeam(db, { eventId, teamId: design.id, name: "Tech", ...panel })
      ).rejects.toMatchObject({ code: "CONFLICT" });
    });

    it("hides a team of another event", async () => {
      const other = await insertEvent(db);
      const foreign = await insertTeam(db, other.id, "Elsewhere");

      await expect(
        updateTeam(db, { eventId, teamId: foreign.id, name: "Mine", ...panel })
      ).rejects.toMatchObject({
        code: "NOT_FOUND",
        message: "[team] Team not found",
      });
    });
  });

  describe("deleteTeam", () => {
    it("removes the team and its hosts' links to it", async () => {
      const tech = await insertTeam(db, eventId, "Tech");
      const member = await insertMember(db, {
        eventId,
        user: alice,
        role: "host",
        status: "active",
      });
      await db
        .insert(memberTeam)
        .values({ memberId: member.id, teamId: tech.id });

      await deleteTeam(db, { eventId, teamId: tech.id });

      expect(await listTeams(db, eventId)).toEqual([]);
      expect(await db.query.memberTeam.findMany()).toEqual([]);
    });

    it("refuses a team guests have chosen", async () => {
      const tech = await insertTeam(db, eventId, "Tech");
      const [chooser] = await db
        .insert(guest)
        .values({
          eventId,
          name: "Gina",
          email: "gina@example.com",
          tokenHash: "hash",
          status: "submitted",
        })
        .returning();
      await db
        .insert(guestTeam)
        .values({ guestId: chooser?.id ?? "", teamId: tech.id });

      await expect(
        deleteTeam(db, { eventId, teamId: tech.id })
      ).rejects.toMatchObject({
        code: "CONFLICT",
        message: "[team] Guests have chosen this team",
      });
    });

    it("refuses a team with meetings", async () => {
      const tech = await insertTeam(db, eventId, "Tech");
      const [scheduled] = await db
        .insert(meeting)
        .values({
          eventId,
          startsAt: new Date("2027-01-11T02:00:00Z"),
          endsAt: new Date("2027-01-11T02:30:00Z"),
          format: "online",
          teamSetKey: tech.id,
        })
        .returning();
      await db
        .insert(meetingTeam)
        .values({ meetingId: scheduled?.id ?? "", teamId: tech.id });

      await expect(
        deleteTeam(db, { eventId, teamId: tech.id })
      ).rejects.toMatchObject({
        code: "CONFLICT",
        message: "[team] This team has meetings",
      });
    });

    it("hides an unknown team", async () => {
      await expect(
        deleteTeam(db, { eventId, teamId: newId("team") })
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });
});
