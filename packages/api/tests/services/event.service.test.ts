import type { Database } from "@bmc/db";
import { newId } from "@bmc/db/lib/id";
import { event } from "@bmc/db/schema/event";
import { eventMember } from "@bmc/db/schema/event-member";
import { team } from "@bmc/db/schema/team";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import {
  closeEvent,
  createEvent,
  deleteEvent,
  getEvent,
  getPublicEvent,
  listEventsForUser,
  openEvent,
  updateEvent,
} from "../../src/services/event.service";
import type { TestUser } from "../helpers/db";
import {
  createTestDb,
  createUser,
  eventSettings,
  insertEvent,
  insertMember,
} from "../helpers/db";

const PUBLIC_SLUG = /^[0-9a-hjkmnp-tv-z]{10}$/u;

describe("event service", () => {
  let db: Database;
  let alice: TestUser;
  let bob: TestUser;

  beforeEach(async () => {
    db = await createTestDb();
    alice = await createUser(db, "alice");
    bob = await createUser(db, "bob");
  });

  describe("createEvent", () => {
    it("creates a draft event with a random public slug", async () => {
      const created = await createEvent(db, alice, eventSettings);

      expect(created).toMatchObject({ ...eventSettings, status: "draft" });
      expect(created.id.startsWith("evt_")).toBe(true);
      expect(created.publicSlug).toMatch(PUBLIC_SLUG);
    });

    it("makes the creator an active organiser", async () => {
      const created = await createEvent(db, alice, eventSettings);

      const members = await db
        .select()
        .from(eventMember)
        .where(eq(eventMember.eventId, created.id));

      expect(members).toEqual([
        expect.objectContaining({
          userId: alice.id,
          email: alice.email,
          role: "organiser",
          status: "active",
        }),
      ]);
    });
  });

  describe("listEventsForUser", () => {
    it("lists only events where the user is an active member, with their role", async () => {
      const organised = await createEvent(db, alice, eventSettings);
      const hosted = await insertEvent(db, { name: "Hosted" });
      await insertMember(db, {
        eventId: hosted.id,
        user: alice,
        role: "host",
        status: "active",
      });
      const removed = await insertEvent(db, { name: "Removed" });
      await insertMember(db, {
        eventId: removed.id,
        user: alice,
        role: "host",
        status: "removed",
      });
      await createEvent(db, bob, { ...eventSettings, name: "Bob's" });

      const listed = await listEventsForUser(db, alice.id);

      expect(listed.map(({ id, role }) => ({ id, role }))).toEqual(
        expect.arrayContaining([
          { id: organised.id, role: "organiser" },
          { id: hosted.id, role: "host" },
        ])
      );
      expect(listed).toHaveLength(2);
    });
  });

  describe("listEventsForUser order", () => {
    it("lists the newest event first", async () => {
      const ids = await Promise.all(
        ["01", "03", "02"].map(async (day) => {
          const created = await insertEvent(db, {
            createdAt: new Date(`2026-12-${day}T00:00:00Z`),
          });
          await insertMember(db, {
            eventId: created.id,
            user: alice,
            role: "host",
            status: "active",
          });
          return created.id;
        })
      );

      const listed = await listEventsForUser(db, alice.id);

      expect(listed.map(({ id }) => id)).toEqual([ids[1], ids[2], ids[0]]);
    });
  });

  describe("getEvent", () => {
    it("returns the event", async () => {
      const created = await createEvent(db, alice, eventSettings);

      expect(await getEvent(db, created.id)).toEqual(created);
    });

    it("throws NOT_FOUND for an unknown event, naming the module", async () => {
      await expect(getEvent(db, newId("evt"))).rejects.toMatchObject({
        code: "NOT_FOUND",
        message: "[event] Event not found",
      });
    });
  });

  describe("updateEvent", () => {
    it("replaces the settings and keeps status and slug", async () => {
      const created = await createEvent(db, alice, eventSettings);
      const settings = {
        ...eventSettings,
        name: "Renamed",
        mode: "bulk",
        bulkDeadline: new Date("2027-01-08T10:00:00Z"),
        autoReassign: true,
      } as const;

      const updated = await updateEvent(db, created.id, settings);

      expect(updated).toMatchObject({
        ...settings,
        status: "draft",
        publicSlug: created.publicSlug,
      });
    });
  });

  describe("openEvent and closeEvent", () => {
    it("opens a draft, closes it, then opens it again", async () => {
      const { id } = await createEvent(db, alice, eventSettings);

      expect((await openEvent(db, id)).status).toBe("open");
      expect((await closeEvent(db, id)).status).toBe("closed");
      expect((await openEvent(db, id)).status).toBe("open");
    });

    it("refuses to open an event that is already open", async () => {
      const { id } = await insertEvent(db, { status: "open" });

      await expect(openEvent(db, id)).rejects.toMatchObject({
        code: "CONFLICT",
        message: "[event] Cannot change an event from open to open",
      });
    });

    it.each(["draft", "closed"] as const)(
      "refuses to close an event that is %s",
      async (status) => {
        const { id } = await insertEvent(db, { status });

        await expect(closeEvent(db, id)).rejects.toMatchObject({
          code: "CONFLICT",
        });
      }
    );
  });

  describe("deleteEvent", () => {
    it("deletes the event and its rows", async () => {
      const { id } = await createEvent(db, alice, eventSettings);
      await db
        .insert(team)
        .values({ eventId: id, name: "Tech", panelMin: 1, panelMax: 2 });

      await deleteEvent(db, id);

      expect(await db.select().from(event)).toEqual([]);
      expect(await db.select().from(eventMember)).toEqual([]);
      expect(await db.select().from(team)).toEqual([]);
    });
  });

  describe("getPublicEvent", () => {
    it.each(["open", "closed"] as const)(
      "returns only public fields of an event that is %s",
      async (status) => {
        const created = await insertEvent(db, { status });

        expect(await getPublicEvent(db, created.publicSlug)).toEqual({
          name: created.name,
          publicSlug: created.publicSlug,
          slotMinutes: created.slotMinutes,
          format: created.format,
          access: created.access,
          timeZone: created.timeZone,
          startsOn: created.startsOn,
          endsOn: created.endsOn,
          status,
        });
      }
    );

    it("hides a draft event", async () => {
      const created = await insertEvent(db);

      await expect(
        getPublicEvent(db, created.publicSlug)
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });

    it("throws NOT_FOUND for an unknown slug", async () => {
      await expect(getPublicEvent(db, "nosuchslug")).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
    });
  });
});
