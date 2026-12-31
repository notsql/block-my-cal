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
  eventSettings,
  insertAccount,
  insertConnection,
  insertEvent,
  insertMember,
} from "../helpers/db";

const LINK_FIELD = /^(?:calendar|sheet|spreadsheet)/u;
const LINK_PROCEDURE = /link/iu;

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

  it("refuses an update that leaves out a setting, saving nothing", async () => {
    const context = { context: contextFor(db, alice) };
    const { id } = await call(
      appRouter.event.create,
      {
        ...eventSettings,
        allowedEmails: ["@example.com"],
        allowLateChanges: true,
        endTime: "17:00",
        startTime: "09:30",
        thankYouMessage: "Thanks!",
        verifyEmail: true,
      },
      context
    );
    const before = await db.query.event.findFirst({ where: { id } });

    for (const setting of [
      "allowLateChanges",
      "allowedEmails",
      "endTime",
      "startTime",
      "thankYouMessage",
      "verifyEmail",
    ]) {
      // biome-ignore lint/performance/noAwaitInLoops: one update at a time.
      await expect(
        call(
          appRouter.event.update,
          {
            ...eventSettings,
            eventId: id,
            name: "Renamed",
            [setting]: undefined,
          },
          context
        ),
        setting
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    }

    expect(await db.query.event.findFirst({ where: { id } })).toEqual(before);
  });

  describe("times, thank-you message and booking changes", () => {
    const SETTINGS = {
      startTime: "09:30",
      endTime: "17:00",
      thankYouMessage: "Thanks!",
      changeScope: "nothing",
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

    it("are stored as given, even while guests cannot change a booking", async () => {
      const { id } = await create(SETTINGS);
      expect(await get(id)).toMatchObject(SETTINGS);

      const unproven = await create({
        changeScope: "times_only",
        verifyEmail: false,
      });
      expect(await get(unproven.id)).toMatchObject({
        changeScope: "times_only",
      });
    });

    it("can be changed and cleared", async () => {
      const { id } = await create(SETTINGS);
      const cleared = {
        startTime: null,
        endTime: null,
        thankYouMessage: "",
        changeScope: "times_and_answers",
      };

      await update(id, cleared);

      expect(await get(id)).toMatchObject(cleared);
    });

    it("let guests change times and answers until told otherwise", async () => {
      const created = await get((await create()).id);

      expect(created).toMatchObject({ changeScope: "times_and_answers" });
      // The switch that changeScope replaced.
      expect(created).not.toHaveProperty("allowChanges");
    });

    it.each(["nothing", "times_only"] as const)(
      "keep a stored %s when the released web app leaves it out",
      async (changeScope) => {
        const { id } = await create({ changeScope });

        await update(id, { name: "Renamed" });

        expect(await get(id)).toMatchObject({ changeScope, name: "Renamed" });
      }
    );

    it("keep the end time without an end date", async () => {
      const created = await create({ ...SETTINGS, endsOn: null });
      const updated = await create(SETTINGS);
      await update(updated.id, { ...SETTINGS, endsOn: null });

      for (const { id } of [created, updated]) {
        // biome-ignore lint/performance/noAwaitInLoops: one event after another.
        expect(await get(id)).toMatchObject({
          endsOn: null,
          startTime: "09:30",
          endTime: "17:00",
        });
      }
    });

    it("refuse an update whose hours end before they start, over several days", async () => {
      const { id } = await create();

      await expect(
        update(id, {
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

      expect(listed).toMatchObject({ changeScope: "nothing" });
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

    it("are allowed or not as the organiser says", async () => {
      const { id } = await create({ allowLateChanges: true });
      expect(await get(id)).toMatchObject({ allowLateChanges: true });

      await update(id, { allowLateChanges: false });
      expect(await get(id)).toMatchObject({ allowLateChanges: false });

      await update(id, { allowLateChanges: true });
      expect(await get(id)).toMatchObject({ allowLateChanges: true });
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

    it("says emails are verified while only certain ones are allowed", async () => {
      const created = await insertEvent(db, {
        allowedEmails: ["@example.com"],
        verifyEmail: false,
      });
      await insertMember(db, {
        eventId: created.id,
        role: "organiser",
        status: "active",
        user: alice,
      });

      expect(
        await call(
          appRouter.event.get,
          { eventId: created.id },
          { context: contextFor(db, alice) }
        )
      ).toMatchObject({ verifyEmail: true });
    });

    it("leaves what the event is linked to, and linking it, to connection.*", async () => {
      const google = await insertAccount(db, {
        providerId: "google",
        scope: "https://www.googleapis.com/auth/calendar.events",
        user: alice,
      });
      const { id: eventId } = await insertEvent(db);
      await insertConnection(db, {
        accountId: google.id,
        eventId,
        kind: "google-calendar",
      });
      await insertMember(db, {
        eventId,
        role: "organiser",
        status: "active",
        user: alice,
      });

      const found = await call(
        appRouter.event.get,
        { eventId },
        { context: contextFor(db, alice) }
      );

      expect(Object.keys(found).filter((key) => LINK_FIELD.test(key))).toEqual(
        []
      );
      expect(
        Object.keys(appRouter.event).filter((key) => LINK_PROCEDURE.test(key))
      ).toEqual([]);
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
      ).rejects.toMatchObject({
        code: "FORBIDDEN",
        message: "[event] Only organisers can do this",
      });
      expect(await db.query.event.findFirst({ where: { id } })).toBeDefined();
    });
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
