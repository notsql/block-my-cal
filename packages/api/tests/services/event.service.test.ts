import type { Database } from "@bmc/db";
import { newId } from "@bmc/db/lib/id";
import { team } from "@bmc/db/schema/team";
import { beforeEach, describe, expect, it } from "vitest";

import {
  closeEvent,
  createEvent,
  deleteEvent,
  getEvent,
  getPublicEvent,
  linkCalendar,
  listEventsForUser,
  openEvent,
  unlinkCalendar,
  updateEvent,
} from "../../src/services/event.service";
import type { TestUser } from "../helpers/db";
import {
  createTestDb,
  createUser,
  eventSettings,
  insertAccount,
  insertEvent,
  insertMember,
  insertTeam,
} from "../helpers/db";

const PUBLIC_SLUG = /^[0-9a-hjkmnp-tv-z]{10}$/u;

describe("event service", () => {
  let db: Database;
  let alice: TestUser;

  // Runs a change inside an outer transaction, so the advisory locks it takes are still held
  // when we look; true when it took this event's lock.
  const takesEventLock = async (
    eventId: string,
    change: (tx: Database) => Promise<unknown>
  ): Promise<boolean> =>
    await db.transaction(async (tx) => {
      await change(tx);

      const found = await tx.query.event.findFirst({
        where: { id: eventId },
        columns: {},
        extras: {
          held: (t, { sql: raw }) => raw<boolean>`exists (
            select 1 from pg_locks
            where locktype = 'advisory' and granted
              and ((classid::bigint << 32) | objid::bigint) = hashtextextended(${t.id}, 0)
          )`,
        },
      });

      return found?.held === true;
    });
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

      const members = await db.query.eventMember.findMany({
        where: { eventId: created.id },
      });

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
        bulkDeadline: "2027-01-08T18:00",
        autoReassign: true,
      } as const;

      const updated = await updateEvent(db, created.id, settings);

      expect(updated).toMatchObject({
        ...settings,
        // Typed as 18:00 in the event's zone, Singapore, so 10:00 UTC.
        bulkDeadline: new Date("2027-01-08T10:00:00Z"),
        status: "draft",
        publicSlug: created.publicSlug,
      });
    });

    it("takes the event lock, so it waits for an assignment in progress", async () => {
      const { id } = await insertEvent(db);

      expect(
        await takesEventLock(id, (tx) => updateEvent(tx, id, eventSettings))
      ).toBe(true);
    });
  });

  describe("openEvent and closeEvent", () => {
    it("takes the event lock, so a booking in progress finishes first", async () => {
      const { id } = await insertEvent(db, { status: "open" });

      expect(await takesEventLock(id, (tx) => closeEvent(tx, id))).toBe(true);
      expect(await takesEventLock(id, (tx) => openEvent(tx, id))).toBe(true);
    });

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
      await db.insert(team).values({ eventId: id, name: "Tech" });

      await deleteEvent(db, id);

      expect(await db.query.event.findMany()).toEqual([]);
      expect(await db.query.eventMember.findMany()).toEqual([]);
      expect(await db.query.team.findMany()).toEqual([]);
    });
  });

  describe("getPublicEvent", () => {
    it.each(["open", "closed"] as const)(
      "returns only public fields of an event that is %s",
      async (status) => {
        const created = await insertEvent(db, { status, maxTeams: 2 });
        const tech = await insertTeam(db, created.id, "Tech");
        const design = await insertTeam(db, created.id, "Design");

        expect(await getPublicEvent(db, created.publicSlug)).toEqual({
          name: created.name,
          publicSlug: created.publicSlug,
          slotMinutes: created.slotMinutes,
          mode: created.mode,
          format: created.format,
          access: created.access,
          maxTeams: 2,
          timeZone: created.timeZone,
          startsOn: created.startsOn,
          endsOn: created.endsOn,
          bulkDeadline: null,
          status,
          teams: [
            { id: design.id, name: "Design" },
            { id: tech.id, name: "Tech" },
          ],
        });
      }
    );

    it("says a draft event is not published, without its details", async () => {
      const created = await insertEvent(db);

      await expect(
        getPublicEvent(db, created.publicSlug)
      ).rejects.toMatchObject({
        code: "FORBIDDEN",
        message: "[event] This event isn't published yet",
      });
    });

    it("throws NOT_FOUND for an unknown slug", async () => {
      await expect(getPublicEvent(db, "nosuchslug")).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
    });
  });
  describe("linkCalendar", () => {
    const CALENDAR = "https://www.googleapis.com/auth/calendar.events";

    it("links the caller's Google account that has calendar access", async () => {
      const created = await insertEvent(db);
      const google = await insertAccount(db, {
        providerId: "google",
        scope: `openid,email,profile,${CALENDAR}`,
        user: alice,
      });

      const linked = await linkCalendar(db, {
        eventId: created.id,
        userId: alice.id,
      });

      expect(linked.calendarAccountId).toBe(google.id);
    });

    it("refuses when the caller's Google account lacks calendar access", async () => {
      const created = await insertEvent(db);
      await insertAccount(db, {
        providerId: "google",
        scope: "openid,email,profile",
        user: alice,
      });

      await expect(
        linkCalendar(db, { eventId: created.id, userId: alice.id })
      ).rejects.toMatchObject({
        code: "BAD_REQUEST",
        message: "[event] Connect Google Calendar first",
      });
    });

    it("never uses another person's Google account", async () => {
      const created = await insertEvent(db);
      await insertAccount(db, {
        providerId: "google",
        scope: CALENDAR,
        user: bob,
      });

      await expect(
        linkCalendar(db, { eventId: created.id, userId: alice.id })
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });

    it("throws NOT_FOUND for an unknown event", async () => {
      await insertAccount(db, {
        providerId: "google",
        scope: CALENDAR,
        user: alice,
      });

      await expect(
        linkCalendar(db, { eventId: newId("evt"), userId: alice.id })
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });

  describe("unlinkCalendar", () => {
    it("clears the event's calendar account", async () => {
      const google = await insertAccount(db, {
        providerId: "google",
        scope: "https://www.googleapis.com/auth/calendar.events",
        user: alice,
      });
      const created = await insertEvent(db, { calendarAccountId: google.id });

      const unlinked = await unlinkCalendar(db, created.id);

      expect(unlinked.calendarAccountId).toBeNull();
    });
  });
});
