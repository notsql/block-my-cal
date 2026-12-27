import type { Database } from "@bmc/db";
import { eventConnection } from "@bmc/db/schema/event-connection";
import { job } from "@bmc/db/schema/job";
import { call } from "@orpc/server";
import { beforeEach, describe, expect, it } from "vitest";

import { appRouter } from "../../src/router";
import type { TestUser } from "../helpers/db";
import {
  contextFor,
  createTestDb,
  createUser,
  idTokenWith,
  insertAccount,
  insertGuest,
  insertMember,
} from "../helpers/db";
import { addItem } from "../helpers/form";
import type { BookableEvent } from "../helpers/guest";
import { lastEmailedToken, setUpBookableEvent, slot } from "../helpers/guest";

const SHEETS_SCOPE = "https://www.googleapis.com/auth/drive.file";
// Far enough ahead that the slots stay in the future.
const DAY = "2099-01-11";

describe("Google Sheets procedures", () => {
  let db: Database;
  let setUp: BookableEvent;
  let alice: TestUser;
  let eventId: string;
  let accountId: string;

  const asAlice = () => ({ context: contextFor(db, alice) });

  const sheetJobs = async () =>
    await db.query.job.findMany({ where: { kind: "sheet.sync" } });

  const linkDirectly = async () => {
    await db.insert(eventConnection).values({
      eventId,
      kind: "google-sheets",
      accountId,
      settings: { spreadsheetId: null, tabId: null, responsesTabId: null },
    });
  };

  beforeEach(async () => {
    db = await createTestDb();
    setUp = await setUpBookableEvent(
      db,
      { startsOn: DAY, endsOn: "2099-01-12" },
      DAY
    );
    ({ alice, eventId } = setUp);
    accountId = (
      await insertAccount(db, {
        providerId: "google",
        scope: SHEETS_SCOPE,
        user: alice,
        idToken: idTokenWith({ email: "alice.work@gmail.com" }),
      })
    ).id;
  });

  describe("linkSheet and unlinkSheet", () => {
    it("links a sheet the organiser picked, then unlinks it", async () => {
      const linked = await call(
        appRouter.event.linkSheet,
        { eventId, spreadsheetId: "picked-1" },
        asAlice()
      );
      const unlinked = await call(
        appRouter.event.unlinkSheet,
        { eventId },
        asAlice()
      );

      expect(linked).toMatchObject({
        sheetAccountId: accountId,
        spreadsheetId: "picked-1",
      });
      expect(unlinked).toMatchObject({
        sheetAccountId: null,
        spreadsheetId: null,
      });
    });

    it.each(["linkSheet", "unlinkSheet"] as const)(
      "%s is forbidden to a host",
      async (procedure) => {
        const bob = await createUser(db, "bob");
        await insertMember(db, {
          eventId,
          user: bob,
          role: "host",
          status: "active",
        });

        await expect(
          call(
            appRouter.event[procedure],
            { eventId },
            { context: contextFor(db, bob) }
          )
        ).rejects.toMatchObject({ code: "FORBIDDEN" });
      }
    );

    it("names the Google account the sheet belongs to", async () => {
      await linkDirectly();

      const found = await call(appRouter.event.get, { eventId }, asAlice());

      expect(found.sheetEmail).toBe("alice.work@gmail.com");
    });
  });

  describe("keeping the sheet in step", () => {
    it("queues a sync after a change to a linked event", async () => {
      await linkDirectly();

      await call(
        appRouter.team.update,
        { eventId, teamId: setUp.techId, name: "Engineering" },
        asAlice()
      );

      expect(await sheetJobs()).toHaveLength(1);
    });

    it("queues a sync after scheduling picked guests", async () => {
      await linkDirectly();
      const waiting = await insertGuest(db, { eventId });

      await call(
        appRouter.meeting.scheduleGuests,
        { eventId, guestIds: [waiting.id] },
        asAlice()
      );

      expect(await sheetJobs()).toHaveLength(1);
    });

    it("queues a sync after every change to the form", async () => {
      const first = await addItem(db, alice, eventId, { label: "Year" });
      const second = await addItem(db, alice, eventId, { label: "Course" });
      const item = { eventId, itemId: second.id };
      const question = { kind: "short_text", label: "Subject" } as const;
      await linkDirectly();

      const changes = {
        create: () => addItem(db, alice, eventId, { label: "Diet" }),
        import: () =>
          call(
            appRouter.form.import,
            { eventId, title: "Old form", items: [question] },
            asAlice()
          ),
        update: () =>
          call(appRouter.form.update, { ...item, ...question }, asAlice()),
        move: () =>
          call(appRouter.form.move, { ...item, afterId: null }, asAlice()),
        remove: () =>
          call(appRouter.form.remove, { eventId, itemId: first.id }, asAlice()),
      };
      const queued: Record<string, number> = {};

      for (const [name, change] of Object.entries(changes)) {
        // As if the sync before had run, so each change must queue its own.
        // biome-ignore lint/performance/noAwaitInLoops: one change at a time.
        await db.delete(job);
        await change();
        queued[name] = (await sheetJobs()).length;
      }

      expect(queued).toEqual({
        create: 1,
        import: 1,
        update: 1,
        move: 1,
        remove: 1,
      });
    });

    it("queues a sync when a guest is invited", async () => {
      await linkDirectly();

      await call(
        appRouter.guest.invite,
        { eventId, name: "Gina", email: "gina@example.com" },
        asAlice()
      );

      expect(await sheetJobs()).toHaveLength(1);
    });

    it("queues nothing for a read", async () => {
      await linkDirectly();

      await call(appRouter.team.list, { eventId }, asAlice());

      expect(await sheetJobs()).toHaveLength(0);
    });

    it("queues nothing while the event has no sheet", async () => {
      await call(
        appRouter.team.update,
        { eventId, teamId: setUp.techId, name: "Engineering" },
        asAlice()
      );

      expect(await sheetJobs()).toHaveLength(0);
    });

    it("queues a sync when a guest books, and again when they cancel", async () => {
      await linkDirectly();

      await call(
        appRouter.guestBooking.submit,
        {
          slug: setUp.slug,
          name: "Gina",
          email: "gina@example.com",
          teamIds: [setUp.techId],
          slotStarts: [slot("01:00", DAY)],
        },
        { context: contextFor(db, null) }
      );
      const [first] = await sheetJobs();

      expect(first).toBeDefined();

      const token = await lastEmailedToken(db);

      // As if the first sync had run, so the cancel queues a second.
      await db.delete(job);

      await call(
        appRouter.guestBooking.cancel,
        { token },
        { context: contextFor(db, null) }
      );

      expect(await sheetJobs()).toHaveLength(1);
    });
  });
});
