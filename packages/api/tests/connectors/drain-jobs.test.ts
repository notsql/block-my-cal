import type { Database } from "@bmc/db";
import { newId } from "@bmc/db/lib/id";
import { eventMember } from "@bmc/db/schema/event-member";
import { job } from "@bmc/db/schema/job";
import { call } from "@orpc/server";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { JobClients } from "../../src/connectors/drain-jobs";
import { drainJobs } from "../../src/connectors/drain-jobs";
import type { CalendarClient } from "../../src/connectors/google-calendar/client";
import { calendarEventIdFor } from "../../src/connectors/google-calendar/client";
import { linkEventCalendar } from "../../src/connectors/google-calendar/service";
import type { SheetsClient } from "../../src/connectors/google-sheets/client";
import { linkEventSheet } from "../../src/connectors/google-sheets/service";
import type { ExcelClient } from "../../src/connectors/microsoft-excel/client";
import { linkEventWorkbook } from "../../src/connectors/microsoft-excel/service";
import type { OutlookClient } from "../../src/connectors/outlook-calendar/client";
import { linkEventOutlook } from "../../src/connectors/outlook-calendar/service";
import type { VideoCallClient } from "../../src/connectors/video/client";
import { linkEventVideo } from "../../src/connectors/video/video.service";
import type { Email, EmailSender } from "../../src/emails/email";
import { appRouter } from "../../src/router";
import {
  acceptMeeting,
  sendMeetings,
} from "../../src/services/meeting-status.service";
import type { TestUser } from "../helpers/db";
import {
  contextFor,
  createTestDb,
  createUser,
  findJob,
  insertAccount,
  insertJob,
  insertMember,
  signInAs,
  WEB_URL,
} from "../helpers/db";
import type { BookableEvent } from "../helpers/guest";
import {
  interviewsAt,
  lastEmailedGuest,
  meetingsOf,
  NOW,
  setUpBookableEvent,
  slot,
  submitAs,
} from "../helpers/guest";

const MEET_URL = "https://meet.google.com/abc-mnop-xyz";
// Longer than any test may run, so a run that waits this long fails.
const FOREVER_MS = 10 * 60_000;
// Under the test timeout, so a run that spins until its time is up still ends, and fails.
const LONG_MS = 20_000;
// Timers may fire a moment before the clock says they should.
const TIMER_SLACK_MS = 5;

const email = (to: string): Email => ({
  to,
  replyTo: "organiser@example.com",
  subject: "Your interview",
  text: "Hello",
  html: "<p>Hello</p>",
});

const fakeClients = () => ({
  calendar: {
    upsert: vi.fn<CalendarClient["upsert"]>(() =>
      Promise.resolve({ meetUrl: null })
    ),
    remove: vi.fn<CalendarClient["remove"]>(() => Promise.resolve()),
  },
  excel: {
    create: vi.fn<ExcelClient["create"]>(() =>
      Promise.resolve({
        workbookId: "created-1",
        worksheetId: "Meetings",
        webUrl: "https://contoso.test/created-1",
      })
    ),
    findUrl: vi.fn<ExcelClient["findUrl"]>(() =>
      Promise.resolve("https://contoso.test/picked-1")
    ),
    ensureTab: vi.fn<ExcelClient["ensureTab"]>(() => Promise.resolve("{5}")),
    write: vi.fn<ExcelClient["write"]>(() => Promise.resolve()),
  },
  outlook: {
    upsert: vi.fn<OutlookClient["upsert"]>(() =>
      Promise.resolve({ eventId: "AAMk-1" })
    ),
    remove: vi.fn<OutlookClient["remove"]>(() => Promise.resolve()),
  },
  sendEmail: vi.fn<EmailSender>(() => Promise.resolve()),
  sheets: {
    create: vi.fn<SheetsClient["create"]>(() =>
      Promise.resolve({ spreadsheetId: "created-1", tabId: 0 })
    ),
    ensureTab: vi.fn<SheetsClient["ensureTab"]>(() => Promise.resolve(5)),
    write: vi.fn<SheetsClient["write"]>(() => Promise.resolve()),
  },
  video: {
    "google-meet": {
      create: vi.fn<VideoCallClient["create"]>(() => Promise.resolve(MEET_URL)),
    },
    "microsoft-teams": {
      create: vi.fn<VideoCallClient["create"]>(() =>
        Promise.resolve("https://teams.microsoft.com/l/meetup-join/abc")
      ),
    },
  },
});

describe("drainJobs", () => {
  let db: Database;
  let clients: ReturnType<typeof fakeClients> & JobClients;

  const queueEmails = async (count: number) => {
    await db.insert(job).values(
      Array.from({ length: count }, (_, index) => ({
        kind: "email.send" as const,
        payload: email(`guest-${index}@example.com`),
      }))
    );
  };

  const jobsLeft = async () => await db.query.job.findMany();

  beforeEach(async () => {
    db = await createTestDb();
    clients = fakeClients();
  });

  it("sends every queued email, however many batches that takes", async () => {
    await queueEmails(12);

    await drainJobs(db, clients, { maxMs: LONG_MS, paceMs: 0 });

    expect(clients.sendEmail.mock.calls.map(([{ to }]) => to)).toEqual(
      Array.from({ length: 12 }, (_, index) => `guest-${index}@example.com`)
    );
    expect(await jobsLeft()).toEqual([]);
  });

  it("calls no client and does not wait when nothing is due", async () => {
    await insertJob(db, {
      kind: "email.send",
      payload: email("later@example.com"),
      runAfter: new Date(Date.now() + FOREVER_MS),
    });

    await drainJobs(db, clients, { maxMs: FOREVER_MS, paceMs: FOREVER_MS });

    const { calendar, excel, outlook, sendEmail, sheets, video } = clients;
    const fakes = [
      sendEmail,
      ...[calendar, excel, outlook, sheets, ...Object.values(video)].flatMap(
        (client) => Object.values(client)
      ),
    ];
    expect(fakes.flatMap((fake) => fake.mock.calls)).toEqual([]);
  });

  it("tries each failing job once, leaves it to retry later and runs the rest", async () => {
    await queueEmails(7);
    const fine = await insertJob(db, {
      kind: "email.send",
      payload: email("fine@example.com"),
    });
    clients.sendEmail.mockImplementation(({ to }) =>
      to === "fine@example.com"
        ? Promise.resolve()
        : Promise.reject(new Error("[resend] 500: Internal error"))
    );
    const before = Date.now();

    await drainJobs(db, clients, { maxMs: LONG_MS, paceMs: 0 });

    expect(clients.sendEmail).toHaveBeenCalledTimes(8);
    expect(await findJob(db, fine.id)).toBeUndefined();
    const retrying = await jobsLeft();
    expect(retrying).toHaveLength(7);
    for (const { attempts, lastError, runAfter, status } of retrying) {
      expect(status).toBe("pending");
      expect(attempts).toBe(1);
      expect(lastError).toBe("[resend] 500: Internal error");
      expect(runAfter.getTime()).toBeGreaterThan(before);
    }
  });

  it("makes exactly one pass when it has no time, without waiting after it", async () => {
    await queueEmails(12);

    await drainJobs(db, clients, { maxMs: 0, paceMs: FOREVER_MS });

    expect(clients.sendEmail).toHaveBeenCalledTimes(5);
    expect(await jobsLeft()).toHaveLength(7);
  });

  it("starts no pass once its time is up", async () => {
    await queueEmails(12);

    // The second pass could only start after 200 ms, when the time is already up.
    await drainJobs(db, clients, { maxMs: 100, paceMs: 200 });

    expect(clients.sendEmail).toHaveBeenCalledTimes(5);
    expect(await jobsLeft()).toHaveLength(7);
  });

  // Each batch is timed from before the call, which is never later than the first pass starts,
  // so a slow machine cannot fail these.
  it("starts passes at least paceMs apart", async () => {
    await queueEmails(12);
    const sentAt: number[] = [];
    clients.sendEmail.mockImplementation(() => {
      sentAt.push(performance.now());
      return Promise.resolve();
    });
    const began = performance.now();

    await drainJobs(db, clients, { maxMs: LONG_MS, paceMs: 400 });

    expect(sentAt).toHaveLength(12);
    expect((sentAt[5] ?? 0) - began).toBeGreaterThanOrEqual(
      400 - TIMER_SLACK_MS
    );
    expect((sentAt[10] ?? 0) - began).toBeGreaterThanOrEqual(
      800 - 2 * TIMER_SLACK_MS
    );
  });

  it("starts passes a second apart unless told otherwise", async () => {
    await queueEmails(6);
    const sentAt: number[] = [];
    clients.sendEmail.mockImplementation(() => {
      sentAt.push(performance.now());
      return Promise.resolve();
    });
    const began = performance.now();

    await drainJobs(db, clients, { maxMs: LONG_MS });

    expect(sentAt).toHaveLength(6);
    expect((sentAt[5] ?? 0) - began).toBeGreaterThanOrEqual(
      1000 - TIMER_SLACK_MS
    );
  });

  describe("for an event with an accepted meeting", () => {
    let setUp: BookableEvent;
    let guestId: string;
    let meetingId: string;
    let googleAccountId: string;
    let microsoftAccountId: string;

    const request = () => ({
      eventId: setUp.eventId,
      userId: setUp.alice.id,
      now: NOW,
    });

    // Drops what setting up queued, so each test starts from its own jobs.
    const clearQueue = async () => {
      await db.delete(job);
    };

    beforeEach(async () => {
      setUp = await setUpBookableEvent(db, { name: "Committee interviews" });
      googleAccountId = (
        await insertAccount(db, {
          providerId: "google",
          scope: [
            "https://www.googleapis.com/auth/calendar.events",
            "https://www.googleapis.com/auth/meetings.space.created",
            "https://www.googleapis.com/auth/drive.file",
          ].join(","),
          user: setUp.alice,
        })
      ).id;
      microsoftAccountId = (
        await insertAccount(db, {
          providerId: "microsoft",
          scope: "Calendars.ReadWrite,Files.ReadWrite",
          user: setUp.alice,
        })
      ).id;
      await submitAs(db, {
        slug: setUp.slug,
        email: "gina@example.com",
        teamIds: [setUp.techId],
        times: interviewsAt(slot("01:00")),
      });
      const guest = await lastEmailedGuest(db);
      const [drafted] = await meetingsOf(db, setUp.eventId);

      if (!drafted) {
        throw new Error("No meeting was drafted");
      }

      guestId = guest.id;
      meetingId = drafted.id;
      await sendMeetings(db, {
        eventId: setUp.eventId,
        meetingIds: [meetingId],
        sender: { userId: setUp.alice.id, memberId: setUp.host.id },
        now: NOW,
        webUrl: WEB_URL,
      });
      await acceptMeeting(db, { guestId: guest.id, now: NOW });
    });

    it("runs every kind in one pass: email, video, Google Calendar, Outlook, Sheets, Excel", async () => {
      const { eventId } = setUp;
      await linkEventVideo(db, { ...request(), kind: "google-meet" });
      await linkEventSheet(db, request());
      await linkEventWorkbook(db, request());
      await clearQueue();
      // Queued the other way round, so the order is the pass's own.
      await insertJob(db, { kind: "excel.sync", payload: { eventId } });
      await insertJob(db, { kind: "sheet.sync", payload: { eventId } });
      await insertJob(db, {
        kind: "outlook.cancel",
        payload: { accountId: microsoftAccountId, eventId: "AAMk-9" },
      });
      await insertJob(db, {
        kind: "calendar.cancel",
        payload: { accountId: googleAccountId, meetingId: "mtg_gone" },
      });
      await insertJob(db, {
        kind: "video.create",
        payload: { eventId, meetingId },
      });
      await insertJob(db, {
        kind: "email.send",
        payload: email("a@example.com"),
      });
      const order: string[] = [];
      const record = (name: string) => () => {
        order.push(name);
        return Promise.resolve();
      };
      clients.sendEmail.mockImplementation(record("email"));
      clients.video["google-meet"].create.mockImplementation(() => {
        order.push("video");
        return Promise.resolve(MEET_URL);
      });
      clients.calendar.remove.mockImplementation(record("google calendar"));
      clients.outlook.remove.mockImplementation(record("outlook"));
      clients.sheets.write.mockImplementation(record("sheets"));
      clients.excel.write.mockImplementation(record("excel"));

      await drainJobs(db, clients, { maxMs: 0, paceMs: 0 });

      expect(order).toEqual([
        "email",
        "video",
        "google calendar",
        "outlook",
        // Each spreadsheet gets two tabs: Meetings and Responses.
        "sheets",
        "sheets",
        "excel",
        "excel",
      ]);
    });

    it.each<[string, () => unknown[]]>([
      ["by ID", () => [{ guestId }]],
      ["by address, as queued before IDs", () => ["gina@example.com"]],
    ])(
      "sends the confirmation that making a call queues, naming people %s",
      async (_case, confirm) => {
        await linkEventVideo(db, { ...request(), kind: "google-meet" });
        await clearQueue();
        await insertJob(db, {
          kind: "video.create",
          payload: { eventId: setUp.eventId, meetingId, confirm: confirm() },
        });

        await drainJobs(db, clients, { maxMs: LONG_MS, paceMs: 0 });

        expect(clients.sendEmail).toHaveBeenCalledOnce();
        expect(clients.sendEmail.mock.calls[0]?.[0]).toMatchObject({
          to: "gina@example.com",
          replyTo: setUp.alice.email,
          subject: "Meeting confirmed for Committee interviews",
          text: expect.stringContaining(MEET_URL),
        });
        expect(await jobsLeft()).toEqual([]);
      }
    );

    it("confirms to nobody no longer in the database, leaving nothing behind", async () => {
      await linkEventVideo(db, { ...request(), kind: "google-meet" });
      await clearQueue();
      await insertJob(db, {
        kind: "video.create",
        payload: {
          eventId: setUp.eventId,
          meetingId,
          confirm: [{ guestId: newId("gst") }, { memberId: setUp.host.id }],
        },
      });

      await drainJobs(db, clients, { maxMs: LONG_MS, paceMs: 0 });

      expect(clients.sendEmail.mock.calls.map(([{ to }]) => to)).toEqual([
        setUp.alice.email,
      ]);
      expect(await jobsLeft()).toEqual([]);
    });

    it("writes the sheet that a calendar sync queues", async () => {
      await linkEventCalendar(db, request());
      await linkEventSheet(db, request());
      await clearQueue();
      await insertJob(db, {
        kind: "calendar.upsert",
        payload: { eventId: setUp.eventId, meetingId },
      });

      await drainJobs(db, clients, { maxMs: LONG_MS, paceMs: 0 });

      expect(clients.calendar.upsert).toHaveBeenCalledOnce();
      // One sync: the Meetings tab and the Responses tab.
      expect(clients.sheets.write).toHaveBeenCalledTimes(2);
      expect(await jobsLeft()).toEqual([]);
    });

    it("finishes the jobs of somebody whose account is deleted, still emailing everyone else", async () => {
      const { alice, eventId, host } = setUp;
      const bob = await createUser(db, "bob");
      const organiser = await insertMember(db, {
        eventId,
        user: bob,
        role: "organiser",
        status: "active",
      });
      const bobAccount = await insertAccount(db, {
        providerId: "google",
        scope: null,
        user: bob,
      });
      await linkEventVideo(db, { ...request(), kind: "google-meet" });
      await linkEventCalendar(db, request());
      await linkEventSheet(db, request());
      await linkEventWorkbook(db, request());
      await clearQueue();
      const { to: _to, replyTo: _replyTo, ...content } = email("");
      const queued = [
        {
          kind: "email.send",
          payload: { ...content, guestId, replyToId: host.id },
        },
        {
          kind: "email.send",
          payload: { ...content, memberId: organiser.id, replyToId: host.id },
        },
        {
          kind: "email.send",
          payload: { ...content, memberId: host.id, replyToId: organiser.id },
        },
        {
          kind: "video.create",
          payload: {
            eventId,
            meetingId,
            confirm: [{ guestId }, { memberId: host.id }],
          },
        },
        { kind: "calendar.upsert", payload: { eventId, meetingId } },
        { kind: "outlook.upsert", payload: { eventId, meetingId } },
        {
          kind: "calendar.cancel",
          payload: { accountId: googleAccountId, meetingId: "mtg_gone" },
        },
        {
          kind: "outlook.cancel",
          payload: { accountId: microsoftAccountId, eventId: "AAMk-9" },
        },
        { kind: "sheet.sync", payload: { eventId } },
        { kind: "excel.sync", payload: { eventId } },
        {
          kind: "calendar.cancel",
          payload: { accountId: bobAccount.id, meetingId: "mtg_his" },
        },
      ] as const;
      for (const one of queued) {
        // biome-ignore lint/performance/noAwaitInLoops: queued in this order.
        await insertJob(db, one);
      }

      await call(
        appRouter.account.delete,
        { email: alice.email },
        { context: await signInAs(db, alice) }
      );
      await drainJobs(db, clients, { maxMs: LONG_MS, paceMs: 0 });

      const sent = clients.sendEmail.mock.calls.map(([one]) => one);
      expect(new Set(sent.map(({ to }) => to))).toEqual(
        new Set(["gina@example.com", bob.email])
      );
      expect(sent.map(({ replyTo }) => replyTo)).not.toContain(alice.email);
      expect(clients.calendar.remove).toHaveBeenCalledExactlyOnceWith(
        { id: bobAccount.id, userId: bob.id },
        calendarEventIdFor("mtg_his")
      );
      expect(await jobsLeft()).toEqual([]);
    });

    it.each<{
      end: (bob: TestUser) => Promise<unknown>;
      name: string;
    }>([
      {
        name: "is removed",
        end: async (bob) =>
          await call(
            appRouter.eventMember.remove,
            { eventId: setUp.eventId, memberId: setUp.host.id },
            { context: contextFor(db, bob) }
          ),
      },
      {
        name: "was removed before connections went too",
        end: async () =>
          await db
            .update(eventMember)
            .set({ status: "removed" })
            .where(eq(eventMember.id, setUp.host.id)),
      },
    ])(
      "sends nothing more of the event through an organiser's logins once she $name",
      async ({ end }) => {
        const { eventId, techId } = setUp;
        const bob = await createUser(db, "bob");
        await insertMember(db, {
          eventId,
          user: bob,
          role: "organiser",
          status: "active",
        });
        await linkEventVideo(db, { ...request(), kind: "google-meet" });
        await linkEventCalendar(db, request());
        await linkEventOutlook(db, request());
        await linkEventSheet(db, request());
        await linkEventWorkbook(db, request());
        await clearQueue();
        for (const one of [
          { kind: "video.create", payload: { eventId, meetingId } },
          {
            kind: "calendar.upsert",
            payload: { alone: true, eventId, meetingId },
          },
          {
            kind: "outlook.upsert",
            payload: { alone: true, eventId, meetingId },
          },
          { kind: "sheet.sync", payload: { eventId } },
          { kind: "excel.sync", payload: { eventId } },
          // Names the login itself, so the entry still comes off.
          {
            kind: "calendar.cancel",
            payload: { accountId: googleAccountId, meetingId: "mtg_gone" },
          },
          {
            kind: "outlook.cancel",
            payload: { accountId: microsoftAccountId, eventId: "AAMk-9" },
          },
        ] as const) {
          // biome-ignore lint/performance/noAwaitInLoops: queued in this order.
          await insertJob(db, one);
        }

        await end(bob);
        // A later change, which would queue a sync of a sheet still connected.
        await call(
          appRouter.team.update,
          { eventId, teamId: techId, name: "Engineering" },
          { context: contextFor(db, bob) }
        );
        await drainJobs(db, clients, { maxMs: LONG_MS, paceMs: 0 });

        const { calendar, excel, outlook, sheets, video } = clients;
        const called = Object.entries({
          "calendar.upsert": calendar.upsert,
          "excel.create": excel.create,
          "excel.write": excel.write,
          "meet.create": video["google-meet"].create,
          "outlook.upsert": outlook.upsert,
          "sheets.create": sheets.create,
          "sheets.write": sheets.write,
        }).flatMap(([name, fake]) => (fake.mock.calls.length > 0 ? name : []));
        expect(called).toEqual([]);
        expect(calendar.remove).toHaveBeenCalledExactlyOnceWith(
          { id: googleAccountId, userId: setUp.alice.id },
          calendarEventIdFor("mtg_gone")
        );
        expect(outlook.remove).toHaveBeenCalledExactlyOnceWith(
          { id: microsoftAccountId, userId: setUp.alice.id },
          "AAMk-9"
        );
        expect(await jobsLeft()).toEqual([]);
      }
    );

    it("still runs queued calendar and sheet work through an organiser's login once she is made a host", async () => {
      const { alice, eventId, host } = setUp;
      const bob = await createUser(db, "bob");
      await insertMember(db, {
        eventId,
        user: bob,
        role: "organiser",
        status: "active",
      });
      await linkEventCalendar(db, request());
      await linkEventSheet(db, request());
      await clearQueue();
      await insertJob(db, {
        kind: "calendar.upsert",
        payload: { eventId, meetingId },
      });
      await insertJob(db, { kind: "sheet.sync", payload: { eventId } });

      await call(
        appRouter.eventMember.setRole,
        { eventId, memberId: host.id, role: "host" },
        { context: contextFor(db, bob) }
      );
      await drainJobs(db, clients, { maxMs: LONG_MS, paceMs: 0 });

      const login = { id: googleAccountId, userId: alice.id };
      expect(clients.calendar.upsert.mock.calls.map(([by]) => by)).toEqual([
        login,
      ]);
      expect(clients.sheets.write).toHaveBeenCalled();
      expect(clients.sheets.write.mock.calls[0]?.[0]).toEqual(login);
      expect(await jobsLeft()).toEqual([]);
    });

    it("ends when only jobs held back by a running one are left", async () => {
      const removalOf = (id: string) => ({
        kind: "calendar.cancel" as const,
        payload: { accountId: googleAccountId, meetingId: id },
      });
      await clearQueue();
      await insertJob(db, { ...removalOf("mtg_busy"), status: "running" });
      const held = await insertJob(db, removalOf("mtg_busy"));
      await insertJob(db, removalOf("mtg_free"));
      const began = performance.now();

      await drainJobs(db, clients, { maxMs: LONG_MS, paceMs: 0 });

      expect(performance.now() - began).toBeLessThan(LONG_MS);
      expect(clients.calendar.remove).toHaveBeenCalledExactlyOnceWith(
        { id: googleAccountId, userId: setUp.alice.id },
        calendarEventIdFor("mtg_free")
      );
      expect(await findJob(db, held.id)).toEqual(held);
    });
  });
});
