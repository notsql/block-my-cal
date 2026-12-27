import type { Database } from "@bmc/db";
import { newId } from "@bmc/db/lib/id";
import { eventConnection } from "@bmc/db/schema/event-connection";
import { call } from "@orpc/server";
import { beforeEach, describe, expect, it } from "vitest";

import { appRouter } from "../../src/router";
import type { TestUser } from "../helpers/db";
import {
  contextFor,
  createTestDb,
  createUser,
  eventSettings,
  idTokenWith,
  insertAccount,
  insertEvent,
  insertMember,
} from "../helpers/db";

describe("event controller", () => {
  let db: Database;
  let alice: TestUser;

  beforeEach(async () => {
    db = await createTestDb();
    alice = await createUser(db, "alice");
  });

  describe("create", () => {
    it("creates an event for a signed-in user", async () => {
      const created = await call(appRouter.event.create, eventSettings, {
        context: contextFor(db, alice),
      });

      expect(created.name).toBe(eventSettings.name);
    });

    it.each([
      ["an empty name", { name: "" }],
      ["a slot under 5 minutes", { slotMinutes: 0 }],
      ["a slot over 480 minutes", { slotMinutes: 485 }],
      ["a slot that is not a multiple of 5", { slotMinutes: 32 }],
      ["a group cap under 1", { groupCap: 0 }],
      ["hosts per team under 1", { hostsPerTeam: 0 }],
      ["hosts per team that is not whole", { hostsPerTeam: 1.5 }],
      ["a team limit under 1", { maxTeams: 0 }],
      ["an unknown time zone", { timeZone: "Mars/Olympus_Mons" }],
      ["an end before the start", { endsOn: "2027-01-10" }],
      [
        "a deadline that is not a date and time",
        { mode: "bulk", bulkDeadline: "next Friday" } as const,
      ],
      ["an empty deadline", { bulkDeadline: "" }],
      [
        "a malformed deadline in immediate mode",
        { bulkDeadline: "2027-01-08" },
      ],
      [
        "a deadline that is already an exact moment",
        { mode: "bulk", bulkDeadline: "2027-01-08T10:00:00Z" } as const,
      ],
    ])("rejects %s", async (_case, change) => {
      await expect(
        call(
          appRouter.event.create,
          { ...eventSettings, ...change },
          { context: contextFor(db, alice) }
        )
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });

    it.each(["immediate", "bulk"] as const)(
      "stores a deadline typed in the event's time zone, or none, in %s mode",
      async (mode) => {
        const context = contextFor(db, alice);
        const [closing, open] = [
          await call(
            appRouter.event.create,
            { ...eventSettings, mode, bulkDeadline: "2027-01-08T18:00" },
            { context }
          ),
          await call(
            appRouter.event.create,
            { ...eventSettings, mode, bulkDeadline: null },
            { context }
          ),
        ];

        expect(closing).toMatchObject({
          bulkDeadline: new Date("2027-01-08T10:00:00Z"),
          mode,
        });
        expect(open).toMatchObject({ bulkDeadline: null, mode });
      }
    );

    it("stores hosts per team and the team limit", async () => {
      const created = await call(
        appRouter.event.create,
        { ...eventSettings, hostsPerTeam: 2, maxTeams: 3 },
        { context: contextFor(db, alice) }
      );

      expect(created).toMatchObject({ hostsPerTeam: 2, maxTeams: 3 });
    });

    it("accepts an ongoing event with no end date", async () => {
      const created = await call(
        appRouter.event.create,
        { ...eventSettings, endsOn: null },
        { context: contextFor(db, alice) }
      );

      expect(created.endsOn).toBeNull();
    });
  });

  describe("update", () => {
    it.each(["immediate", "bulk"] as const)(
      "sets and clears the deadline in %s mode, leaving the status alone",
      async (mode) => {
        const { id } = await insertEvent(db, { mode, status: "open" });
        await insertMember(db, {
          eventId: id,
          role: "organiser",
          status: "active",
          user: alice,
        });
        const update = async (bulkDeadline: string | null) =>
          await call(
            appRouter.event.update,
            { ...eventSettings, eventId: id, mode, bulkDeadline },
            { context: contextFor(db, alice) }
          );
        const stored = async () =>
          await db.query.event.findFirst({ where: { id } });

        await update("2020-01-08T18:00");
        expect(await stored()).toMatchObject({
          bulkDeadline: new Date("2020-01-08T10:00:00Z"),
          mode,
          status: "open",
        });

        await update(null);
        expect(await stored()).toMatchObject({
          bulkDeadline: null,
          mode,
          status: "open",
        });
      }
    );

    it("refuses a malformed deadline", async () => {
      const { id } = await call(appRouter.event.create, eventSettings, {
        context: contextFor(db, alice),
      });

      await expect(
        call(
          appRouter.event.update,
          { ...eventSettings, eventId: id, bulkDeadline: "next Friday" },
          { context: contextFor(db, alice) }
        )
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });
  });

  describe("times, thank-you message and booking changes", () => {
    const SETTINGS = {
      startTime: "09:30",
      endTime: "17:00",
      thankYouMessage: "Thanks!",
      allowChanges: false,
    };

    const create = async (rules = {}) =>
      await call(
        appRouter.event.create,
        { ...eventSettings, ...rules },
        { context: contextFor(db, alice) }
      );

    const update = async (eventId: string, rules = {}) =>
      await call(
        appRouter.event.update,
        { eventId, ...eventSettings, ...rules },
        { context: contextFor(db, alice) }
      );

    const get = async (eventId: string) =>
      await call(
        appRouter.event.get,
        { eventId },
        { context: contextFor(db, alice) }
      );

    it("start as whole days, no message and changes switched on", async () => {
      const { id } = await create();

      // The organiser's own choice, even though this event's guests cannot change theirs.
      expect(await get(id)).toMatchObject({
        startTime: null,
        endTime: null,
        thankYouMessage: "",
        allowChanges: true,
        verifyEmail: false,
      });
    });

    it("are stored, and stay as they are when an update leaves them out", async () => {
      const { id } = await create(SETTINGS);
      expect(await get(id)).toMatchObject(SETTINGS);

      await update(id, { name: "Renamed" });
      expect(await get(id)).toMatchObject({ ...SETTINGS, name: "Renamed" });
    });

    it("can be changed and cleared", async () => {
      const { id } = await create(SETTINGS);
      const cleared = {
        startTime: null,
        endTime: null,
        thankYouMessage: "",
        allowChanges: true,
      };

      await update(id, cleared);

      expect(await get(id)).toMatchObject(cleared);
    });

    it("keep no end time without an end date", async () => {
      const created = await create({ ...SETTINGS, endsOn: null });
      const updated = await create(SETTINGS);
      await update(updated.id, { ...SETTINGS, endsOn: null });

      for (const { id } of [created, updated]) {
        // biome-ignore lint/performance/noAwaitInLoops: one event after another.
        expect(await get(id)).toMatchObject({
          startTime: "09:30",
          endTime: null,
        });
      }
    });

    it("refuse an update that ends a one-day event before it starts", async () => {
      const { id } = await create();

      await expect(
        update(id, {
          endsOn: eventSettings.startsOn,
          startTime: "17:00",
          endTime: "09:30",
        })
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });

    it("leave the message out of the list of events", async () => {
      await create(SETTINGS);

      const [listed] = await call(appRouter.event.list, undefined, {
        context: contextFor(db, alice),
      });

      expect(listed).toMatchObject({ allowChanges: false });
      expect(listed).not.toHaveProperty("thankYouMessage");
    });
  });

  describe("time changes after the deadline", () => {
    const create = async (rules = {}) =>
      await call(
        appRouter.event.create,
        { ...eventSettings, ...rules },
        { context: contextFor(db, alice) }
      );

    const update = async (eventId: string, rules = {}) =>
      await call(
        appRouter.event.update,
        { eventId, ...eventSettings, ...rules },
        { context: contextFor(db, alice) }
      );

    const get = async (eventId: string) =>
      await call(
        appRouter.event.get,
        { eventId },
        { context: contextFor(db, alice) }
      );

    it("are not allowed when nothing is said", async () => {
      const { id } = await create();

      expect(await get(id)).toMatchObject({ allowLateChanges: false });
    });

    it("are allowed or not as the organiser says", async () => {
      const { id } = await create({ allowLateChanges: true });
      expect(await get(id)).toMatchObject({ allowLateChanges: true });

      await update(id, { allowLateChanges: false });
      expect(await get(id)).toMatchObject({ allowLateChanges: false });

      await update(id, { allowLateChanges: true });
      expect(await get(id)).toMatchObject({ allowLateChanges: true });
    });

    it("stay as they are when an update leaves them out", async () => {
      const { id } = await create({ allowLateChanges: true });

      await update(id, { name: "Renamed" });

      expect(await get(id)).toMatchObject({
        allowLateChanges: true,
        name: "Renamed",
      });
    });
  });

  describe("email rules", () => {
    const create = async (rules = {}) =>
      await call(
        appRouter.event.create,
        { ...eventSettings, ...rules },
        { context: contextFor(db, alice) }
      );

    const update = async (eventId: string, rules = {}) =>
      await call(
        appRouter.event.update,
        { eventId, ...eventSettings, ...rules },
        { context: contextFor(db, alice) }
      );

    const get = async (eventId: string) =>
      await call(
        appRouter.event.get,
        { eventId },
        { context: contextFor(db, alice) }
      );

    it("lets anyone book unverified when none are given", async () => {
      const { id } = await create();

      expect(await get(id)).toMatchObject({
        allowedEmails: [],
        verifyEmail: false,
      });
    });

    it("stores them on create, tidied", async () => {
      const { id } = await create({
        allowedEmails: [" Gina@Example.com ", "@U.NUS.edu", "gina@example.com"],
        verifyEmail: true,
      });

      expect(await get(id)).toMatchObject({
        allowedEmails: ["gina@example.com", "@u.nus.edu"],
        verifyEmail: true,
      });
    });

    it("changes them on update", async () => {
      const { id } = await create({
        allowedEmails: ["gina@example.com"],
        verifyEmail: true,
      });

      await update(id, { allowedEmails: ["@example.com"], verifyEmail: true });
      expect(await get(id)).toMatchObject({
        allowedEmails: ["@example.com"],
        verifyEmail: true,
      });

      await update(id, { allowedEmails: [], verifyEmail: false });
      expect(await get(id)).toMatchObject({
        allowedEmails: [],
        verifyEmail: false,
      });
    });

    it("keeps them when an update leaves them out", async () => {
      const { id } = await create({
        allowedEmails: ["@u.nus.edu"],
        verifyEmail: true,
      });

      await update(id, { name: "Renamed" });

      expect(await get(id)).toMatchObject({
        name: "Renamed",
        allowedEmails: ["@u.nus.edu"],
        verifyEmail: true,
      });
    });

    it("refuses an entry that is neither an address nor a domain", async () => {
      await expect(
        create({ allowedEmails: ["u.nus.edu"] })
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });
  });

  describe("get", () => {
    it("includes the caller's role on the event", async () => {
      const created = await insertEvent(db);
      await insertMember(db, {
        eventId: created.id,
        role: "host",
        status: "active",
        user: alice,
      });

      const found = await call(
        appRouter.event.get,
        { eventId: created.id },
        { context: contextFor(db, alice) }
      );

      expect(found).toMatchObject({ id: created.id, role: "host" });
    });

    it("names the Google account a linked calendar belongs to", async () => {
      const google = await insertAccount(db, {
        providerId: "google",
        scope: "https://www.googleapis.com/auth/calendar.events",
        user: alice,
        idToken: idTokenWith({ email: "alice.work@gmail.com" }),
      });
      const created = await insertEvent(db);
      await db.insert(eventConnection).values({
        eventId: created.id,
        kind: "google-calendar",
        accountId: google.id,
      });
      await insertMember(db, {
        eventId: created.id,
        role: "organiser",
        status: "active",
        user: alice,
      });

      const found = await call(
        appRouter.event.get,
        { eventId: created.id },
        { context: contextFor(db, alice) }
      );

      expect(found.calendarEmail).toBe("alice.work@gmail.com");
    });

    it("rejects an ID of another kind", async () => {
      await expect(
        call(
          appRouter.event.get,
          { eventId: newId("mtg") },
          { context: contextFor(db, alice) }
        )
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });
  });

  describe("delete", () => {
    it("is forbidden to a host", async () => {
      const { id } = await insertEvent(db);
      await insertMember(db, {
        eventId: id,
        user: alice,
        role: "host",
        status: "active",
      });

      await expect(
        call(
          appRouter.event.delete,
          { eventId: id },
          { context: contextFor(db, alice) }
        )
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
    });
  });

  describe("linkCalendar and unlinkCalendar", () => {
    it("links the organiser's calendar, then unlinks it", async () => {
      const { id } = await insertEvent(db);
      await insertMember(db, {
        eventId: id,
        user: alice,
        role: "organiser",
        status: "active",
      });
      const google = await insertAccount(db, {
        providerId: "google",
        scope: "https://www.googleapis.com/auth/calendar.events",
        user: alice,
      });
      const context = { context: contextFor(db, alice) };

      const linked = await call(
        appRouter.event.linkCalendar,
        { eventId: id },
        context
      );
      const unlinked = await call(
        appRouter.event.unlinkCalendar,
        { eventId: id },
        context
      );

      expect(linked.calendarAccountId).toBe(google.id);
      expect(unlinked.calendarAccountId).toBeNull();
    });

    it.each(["linkCalendar", "unlinkCalendar"] as const)(
      "%s is forbidden to a host",
      async (procedure) => {
        const { id } = await insertEvent(db);
        await insertMember(db, {
          eventId: id,
          user: alice,
          role: "host",
          status: "active",
        });

        await expect(
          call(
            appRouter.event[procedure],
            { eventId: id },
            { context: contextFor(db, alice) }
          )
        ).rejects.toMatchObject({ code: "FORBIDDEN" });
      }
    );
  });

  describe("getPublic", () => {
    it("needs no session", async () => {
      const { publicSlug } = await insertEvent(db, { status: "open" });

      const found = await call(
        appRouter.event.getPublic,
        { slug: publicSlug },
        { context: contextFor(db, null) }
      );

      expect(found.publicSlug).toBe(publicSlug);
    });
  });
});
