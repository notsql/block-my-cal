import type { Database } from "@bmc/db";
import { eventConnection } from "@bmc/db/schema/event-connection";
import type { EventMember } from "@bmc/db/schema/event-member";
import { job } from "@bmc/db/schema/job";
import { meeting } from "@bmc/db/schema/meeting";
import { memberAvailability } from "@bmc/db/schema/member-availability";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { CalendarClient } from "../../../src/connectors/google-calendar/client";
import {
  CalendarAccessError,
  calendarEventIdFor,
} from "../../../src/connectors/google-calendar/client";
import {
  linkEventCalendar,
  runCalendarJobs,
} from "../../../src/connectors/google-calendar/service";
import {
  findConnectionRow,
  setAccountBroken,
  unlinkConnection,
} from "../../../src/services/connection.service";
import { cancelBooking } from "../../../src/services/guest-booking.service";
import {
  clearHost,
  moveMeeting,
  reassignMeeting,
  swapHost,
} from "../../../src/services/meeting-edit.service";
import { removeMemberWithRepairs } from "../../../src/services/meeting-repair.service";
import {
  acceptMeeting,
  cancelMeeting,
  deleteEventAndMeetings,
  sendMeetings,
} from "../../../src/services/meeting-status.service";
import type { TestUser } from "../../helpers/db";
import {
  addToTeams,
  calendarEventOf,
  createTestDb,
  createUser,
  findJob,
  insertAccount,
  insertBlock,
  insertJob,
  insertMember,
  WEB_URL,
} from "../../helpers/db";
import type { BookableEvent } from "../../helpers/guest";
import {
  DAY,
  emailRecipients,
  emailsSent,
  interviewsAt,
  lastEmailedGuest,
  meetingsOf,
  NOW,
  setUpBookableEvent,
  slot,
  submitAs,
} from "../../helpers/guest";

const MEET_URL = "https://meet.google.com/abc-defg-hij";
const CONFIRMED = "Meeting confirmed for Committee interviews";

const fakeCalendar = () => ({
  upsert: vi.fn<CalendarClient["upsert"]>(() =>
    Promise.resolve({ meetUrl: MEET_URL })
  ),
  remove: vi.fn<CalendarClient["remove"]>(() => Promise.resolve()),
});

describe("calendar service", () => {
  let db: Database;
  let setUp: BookableEvent;
  let alice: TestUser;
  let eventId: string;
  let accountId: string;
  let calendar: ReturnType<typeof fakeCalendar>;

  const calendarJobs = async () =>
    await db.query.job.findMany({
      where: { kind: { in: ["calendar.upsert", "calendar.cancel"] } },
      orderBy: { createdAt: "asc" },
    });

  const calendarRow = async () =>
    await findConnectionRow(db, eventId, "google-calendar");

  const meetingRow = async (meetingId: string) =>
    await db.query.meeting.findFirst({ where: { id: meetingId } });

  const link = async () => {
    await linkEventCalendar(db, { eventId, userId: alice.id, now: NOW });
  };

  // Books Gina at 01:00Z with Alice on the panel, then sends the meeting.
  const sentMeeting = async () => {
    await submitAs(db, {
      slug: setUp.slug,
      email: "gina@example.com",
      teamIds: [setUp.techId],
      times: interviewsAt(slot("01:00")),
    });
    const guest = await lastEmailedGuest(db);
    const [drafted] = await meetingsOf(db, eventId);

    if (!drafted) {
      throw new Error("No meeting was drafted");
    }

    await sendMeetings(db, {
      eventId,
      meetingIds: [drafted.id],
      sender: { userId: alice.id, memberId: setUp.host.id },
      now: NOW,
      webUrl: WEB_URL,
    });

    return { guest, meetingId: drafted.id };
  };

  const acceptedMeeting = async () => {
    const sent = await sentMeeting();
    await acceptMeeting(db, { guestId: sent.guest.id, now: NOW });

    return sent;
  };

  // Bob, a second Tech host, free from 01:00Z to 03:00Z.
  const addBob = async (): Promise<{ bob: TestUser; bobHost: EventMember }> => {
    const bob = await createUser(db, "bob");
    const bobHost = await insertMember(db, {
      eventId,
      user: bob,
      role: "host",
      status: "active",
    });
    await addToTeams(db, bobHost.id, [setUp.techId]);
    await insertBlock(db, {
      eventId,
      memberId: bobHost.id,
      startsAt: `${DAY}T01:00:00Z`,
      endsAt: `${DAY}T03:00:00Z`,
    });

    return { bob, bobHost };
  };

  const confirmations = async () =>
    (await emailsSent(db))
      .filter(({ subject }) => subject === CONFIRMED)
      .map(({ to }) => to);

  const breakLink = async () => {
    await setAccountBroken(db, "google-calendar", accountId, NOW);
  };

  const refuseAccess = () => {
    calendar.upsert.mockRejectedValue(
      new CalendarAccessError("Google refused access with 401")
    );
  };

  // Brings retries forward so the next run picks them up.
  const retryNow = async () => {
    await db.update(job).set({ runAfter: new Date(0) });
  };

  beforeEach(async () => {
    db = await createTestDb();
    setUp = await setUpBookableEvent(db, {
      name: "Committee interviews",
      video: "google_meet",
    });
    ({ alice, eventId } = setUp);
    accountId = (
      await insertAccount(db, {
        providerId: "google",
        scope: "https://www.googleapis.com/auth/calendar.events",
        user: alice,
      })
    ).id;
    calendar = fakeCalendar();
  });

  it("queues a sheet sync once Google gives the meeting a Meet link", async () => {
    await db.insert(eventConnection).values({
      eventId,
      kind: "google-sheets",
      accountId,
      settings: { spreadsheetId: null, tabId: null, responsesTabId: null },
    });
    await link();
    await acceptedMeeting();
    await db.delete(job).where(eq(job.kind, "sheet.sync"));

    await runCalendarJobs(db, calendar);

    expect(
      await db.query.job.findMany({ where: { kind: "sheet.sync" } })
    ).toHaveLength(1);
  });

  it("puts an accepted meeting on the linked calendar with its panel and guests", async () => {
    await link();
    const { meetingId } = await acceptedMeeting();

    await runCalendarJobs(db, calendar);

    expect(calendar.upsert).toHaveBeenCalledExactlyOnceWith(
      { id: accountId, userId: alice.id },
      expect.objectContaining({
        eventId: calendarEventIdFor(meetingId),
        conferenceRequestId: meetingId,
        summary: "Committee interviews: Gina",
        startsAt: slot("01:00"),
        endsAt: slot("01:30"),
        timeZone: "Asia/Singapore",
        attendees: [alice.email, "gina@example.com"],
      })
    );
    expect(await calendarEventOf(db, meetingId, "google-calendar")).toBe(
      calendarEventIdFor(meetingId)
    );
    expect((await meetingRow(meetingId))?.meetUrl).toBe(MEET_URL);
    expect(await calendarJobs()).toEqual([]);
  });

  it("lets Google invite everyone instead of emailing a confirmation", async () => {
    await link();
    const { guest } = await sentMeeting();
    const before = await emailsSent(db);

    await acceptMeeting(db, { guestId: guest.id, now: NOW });

    expect(await emailsSent(db)).toEqual(before);
    expect(await calendarJobs()).toHaveLength(1);
  });

  it("queues nothing for an event without a linked calendar", async () => {
    await acceptedMeeting();

    expect(await calendarJobs()).toEqual([]);
  });

  it("leaves a sent meeting off the calendar until a guest accepts", async () => {
    await link();
    const { meetingId } = await sentMeeting();
    await clearHost(db, {
      eventId,
      meetingId,
      memberId: setUp.host.id,
      replyToId: setUp.host.id,
    });

    await runCalendarJobs(db, calendar);

    expect(calendar.upsert).not.toHaveBeenCalled();
    expect(calendar.remove).not.toHaveBeenCalled();
  });

  it("updates the calendar when the panel changes", async () => {
    await link();
    const { meetingId } = await acceptedMeeting();
    await runCalendarJobs(db, calendar);

    await clearHost(db, {
      eventId,
      meetingId,
      memberId: setUp.host.id,
      replyToId: setUp.host.id,
    });
    await runCalendarJobs(db, calendar);

    expect(calendar.upsert).toHaveBeenCalledTimes(2);
    expect(calendar.upsert.mock.calls[1]?.[1].attendees).toEqual([
      "gina@example.com",
    ]);
  });

  it("keeps a moved meeting on the calendar at its new time while guests accept again", async () => {
    await link();
    const { meetingId } = await acceptedMeeting();
    await runCalendarJobs(db, calendar);

    await moveMeeting(db, {
      eventId,
      meetingId,
      startsAt: slot("02:00"),
      roomId: null,
      replyToId: setUp.host.id,
      webUrl: WEB_URL,
    });
    await runCalendarJobs(db, calendar);

    expect(calendar.upsert).toHaveBeenCalledTimes(2);
    expect(calendar.upsert.mock.calls[1]?.[1]).toMatchObject({
      startsAt: slot("02:00"),
      endsAt: slot("02:30"),
    });
  });

  it("removes a cancelled meeting from the calendar", async () => {
    await link();
    const { meetingId } = await acceptedMeeting();
    await runCalendarJobs(db, calendar);

    await cancelMeeting(db, { eventId, meetingId, replyToId: setUp.host.id });
    await runCalendarJobs(db, calendar);

    expect(calendar.remove).toHaveBeenCalledExactlyOnceWith(
      { id: accountId, userId: alice.id },
      calendarEventIdFor(meetingId)
    );
    expect(await calendarEventOf(db, meetingId, "google-calendar")).toBeNull();
    expect((await meetingRow(meetingId))?.meetUrl).toBeNull();
  });

  it("removes the meeting once its only guest leaves", async () => {
    await link();
    const { guest, meetingId } = await acceptedMeeting();
    await runCalendarJobs(db, calendar);

    await cancelBooking(db, guest.id);
    await runCalendarJobs(db, calendar);

    expect(calendar.remove).toHaveBeenCalledExactlyOnceWith(
      { id: accountId, userId: alice.id },
      calendarEventIdFor(meetingId)
    );
  });

  it("removes a deleted event's meetings from the calendar", async () => {
    await link();
    const { meetingId } = await acceptedMeeting();
    await runCalendarJobs(db, calendar);

    await deleteEventAndMeetings(db, {
      eventId,
      replyTo: alice.email,
      now: NOW,
    });
    await runCalendarJobs(db, calendar);

    expect(calendar.remove).toHaveBeenCalledExactlyOnceWith(
      { id: accountId, userId: alice.id },
      calendarEventIdFor(meetingId)
    );
  });

  it("does nothing once the calendar is unlinked", async () => {
    await link();
    await acceptedMeeting();
    await unlinkConnection(db, eventId, "google-calendar");

    await runCalendarJobs(db, calendar);

    expect(calendar.upsert).not.toHaveBeenCalled();
    expect(await calendarJobs()).toEqual([]);
  });

  it("marks the link broken when Google refuses access, and retries later", async () => {
    await link();
    await acceptedMeeting();
    calendar.upsert.mockRejectedValueOnce(
      new CalendarAccessError("Google refused access with 401")
    );

    await runCalendarJobs(db, calendar);

    expect((await calendarRow())?.brokenAt).toBeInstanceOf(Date);
    expect(await calendarJobs()).toMatchObject([
      {
        status: "pending",
        lastError: "[calendar] Google refused access with 401",
      },
    ]);
  });

  it("clears the broken mark once Google accepts access again", async () => {
    await link();
    await acceptedMeeting();
    await breakLink();

    await runCalendarJobs(db, calendar);

    expect((await calendarRow())?.brokenAt).toBeNull();
  });

  it("linking puts the meetings already accepted on the calendar", async () => {
    const { meetingId } = await acceptedMeeting();

    await link();
    await runCalendarJobs(db, calendar);

    expect(calendar.upsert).toHaveBeenCalledExactlyOnceWith(
      { id: accountId, userId: alice.id },
      expect.objectContaining({
        eventId: calendarEventIdFor(meetingId),
      })
    );
  });

  it("linking again clears the broken mark", async () => {
    await link();
    await breakLink();

    await link();

    expect((await calendarRow())?.brokenAt).toBeNull();
  });
  it("updates the calendar when a host is swapped", async () => {
    await link();
    const { meetingId } = await acceptedMeeting();
    const { bob, bobHost } = await addBob();
    await runCalendarJobs(db, calendar);

    await swapHost(db, {
      eventId,
      meetingId,
      fromMemberId: setUp.host.id,
      toMemberId: bobHost.id,
      replyToId: setUp.host.id,
    });
    await runCalendarJobs(db, calendar);

    expect(calendar.upsert.mock.calls.at(-1)?.[1].attendees).toEqual([
      bob.email,
      "gina@example.com",
    ]);
  });

  it("updates the calendar when a meeting is reassigned", async () => {
    await link();
    const { meetingId } = await acceptedMeeting();
    const { bob } = await addBob();
    await runCalendarJobs(db, calendar);
    await db
      .delete(memberAvailability)
      .where(eq(memberAvailability.memberId, setUp.host.id));
    await db.update(meeting).set({ needsAttention: true });

    await reassignMeeting(db, { eventId, meetingId, replyToId: setUp.host.id });
    await runCalendarJobs(db, calendar);

    expect(calendar.upsert.mock.calls.at(-1)?.[1].attendees).toEqual([
      bob.email,
      "gina@example.com",
    ]);
  });

  it("updates the calendar when a host is removed from the event", async () => {
    await link();
    const { meetingId } = await acceptedMeeting();
    const { bob, bobHost } = await addBob();
    await swapHost(db, {
      eventId,
      meetingId,
      fromMemberId: setUp.host.id,
      toMemberId: bobHost.id,
      replyToId: setUp.host.id,
    });
    await runCalendarJobs(db, calendar);

    await removeMemberWithRepairs(db, {
      callerId: setUp.host.id,
      eventId,
      memberId: bobHost.id,
      replyToId: setUp.host.id,
      now: NOW,
    });
    await runCalendarJobs(db, calendar);

    expect(calendar.upsert.mock.calls.at(-1)?.[1].attendees).not.toContain(
      bob.email
    );
  });

  it("emails the confirmation when a guest accepts while the link is broken", async () => {
    await link();
    await breakLink();
    const { guest } = await sentMeeting();

    await acceptMeeting(db, { guestId: guest.id, now: NOW });

    expect(await confirmations()).toEqual(["gina@example.com", alice.email]);
    expect(await calendarJobs()).toHaveLength(1);
  });

  it("emails the confirmation once when Google refuses a meeting not yet on the calendar", async () => {
    await link();
    const { guest } = await acceptedMeeting();
    refuseAccess();

    await runCalendarJobs(db, calendar);
    await retryNow();
    await runCalendarJobs(db, calendar);

    expect(calendar.upsert).toHaveBeenCalledTimes(2);
    expect(await confirmations()).toEqual(["gina@example.com", alice.email]);
    expect((await emailRecipients(db)).slice(-2)).toEqual([
      { guestId: guest.id, replyToId: setUp.host.id },
      { memberId: setUp.host.id, replyToId: setUp.host.id },
    ]);
  });

  it("sends no confirmation when Google refuses an update to a meeting already on it", async () => {
    await link();
    const { meetingId } = await acceptedMeeting();
    await runCalendarJobs(db, calendar);
    refuseAccess();

    await clearHost(db, {
      eventId,
      meetingId,
      memberId: setUp.host.id,
      replyToId: setUp.host.id,
    });
    await runCalendarJobs(db, calendar);

    expect(await confirmations()).toEqual([]);
  });

  it("reads the event's connections once per sync", async () => {
    await link();
    await acceptedMeeting();
    const reads = [
      vi.spyOn(db.query.eventConnection, "findFirst"),
      vi.spyOn(db.query.eventConnection, "findMany"),
    ];

    await runCalendarJobs(db, calendar);

    expect(calendar.upsert).toHaveBeenCalledOnce();
    expect(reads.flatMap((read) => read.mock.calls)).toHaveLength(1);
  });

  it("gives up on a job whose payload it cannot read", async () => {
    await db.insert(job).values({ kind: "calendar.upsert", payload: {} });

    await runCalendarJobs(db, calendar);

    expect(await calendarJobs()).toMatchObject([
      { status: "failed", lastError: expect.stringContaining("payload") },
    ]);
  });

  describe("claiming jobs", () => {
    const removalOf = (meetingId: string) => ({
      kind: "calendar.cancel" as const,
      payload: { accountId, meetingId },
    });

    const syncOf = (meetingId: string) => ({
      kind: "calendar.upsert" as const,
      payload: { eventId, meetingId },
    });

    const removed = () => calendar.remove.mock.calls.map(([, id]) => id);

    // The attempts a job had used each time a removal ran: its row is gone afterwards.
    const attemptsWhileRemoving = (id: string) => {
      const attempts: (number | undefined)[] = [];
      calendar.remove.mockImplementation(async () => {
        attempts.push((await findJob(db, id))?.attempts);
      });

      return attempts;
    };

    it("tells how many jobs it claimed, failed ones included", async () => {
      await insertJob(db, removalOf("mtg_1"));
      await insertJob(db, removalOf("mtg_2"));
      await insertJob(db, { kind: "calendar.upsert", payload: {} });
      calendar.remove.mockRejectedValueOnce(new Error("Google answered 500"));

      expect(await runCalendarJobs(db, calendar)).toBe(3);
      expect(await runCalendarJobs(db, calendar)).toBe(0);
    });

    it("holds a removal back, untouched, until the running sync of its meeting is done", async () => {
      const running = await insertJob(db, {
        ...syncOf("mtg_1"),
        status: "running",
        attempts: 1,
      });
      const held = await insertJob(db, {
        ...removalOf("mtg_1"),
        attempts: 2,
        runAfter: new Date(Date.now() - 60_000),
      });

      expect(await runCalendarJobs(db, calendar)).toBe(0);
      expect(calendar.remove).not.toHaveBeenCalled();
      expect(await findJob(db, held.id)).toEqual(held);

      await db.delete(job).where(eq(job.id, running.id));
      const attempts = attemptsWhileRemoving(held.id);

      expect(await runCalendarJobs(db, calendar)).toBe(1);
      expect(removed()).toEqual([calendarEventIdFor("mtg_1")]);
      expect(attempts).toEqual([3]);
      expect(await findJob(db, held.id)).toBeUndefined();
    });

    it("still claims another meeting of the same event", async () => {
      await insertJob(db, { ...syncOf("mtg_1"), status: "running" });
      const held = await insertJob(db, syncOf("mtg_1"));
      const other = await insertJob(db, syncOf("mtg_2"));

      expect(await runCalendarJobs(db, calendar)).toBe(1);
      expect(await findJob(db, held.id)).toEqual(held);
      expect(await findJob(db, other.id)).toBeUndefined();
    });

    it("fills the batch with other meetings when the first in the queue are held back", async () => {
      await insertJob(db, { ...syncOf("mtg_busy"), status: "running" });
      await db
        .insert(job)
        .values(Array.from({ length: 5 }, () => removalOf("mtg_busy")));
      const others = ["mtg_1", "mtg_2", "mtg_3", "mtg_4", "mtg_5"];
      await db.insert(job).values(others.map(removalOf));

      expect(await runCalendarJobs(db, calendar)).toBe(5);
      expect(removed()).toEqual(others.map(calendarEventIdFor));
    });

    it("picks up a stale running job, which holds nothing back", async () => {
      const stale = await insertJob(db, {
        ...syncOf("mtg_1"),
        status: "running",
        attempts: 1,
        updatedAt: new Date(Date.now() - 11 * 60_000),
      });
      const waiting = await insertJob(db, removalOf("mtg_1"));
      const attempts = attemptsWhileRemoving(waiting.id);

      expect(await runCalendarJobs(db, calendar)).toBe(2);
      expect(attempts).toEqual([1]);
      expect(await findJob(db, stale.id)).toBeUndefined();
      expect(await findJob(db, waiting.id)).toBeUndefined();
    });

    it("runs two due jobs for one meeting in the same batch, one after the other in queue order", async () => {
      await link();
      const { meetingId } = await acceptedMeeting();
      await insertJob(db, removalOf(meetingId));
      const steps: string[] = [];
      calendar.upsert.mockImplementation(async () => {
        steps.push("upsert started");
        await Promise.resolve();
        steps.push("upsert finished");
        return { meetUrl: MEET_URL };
      });
      calendar.remove.mockImplementation(() => {
        steps.push("removed");
        return Promise.resolve();
      });

      expect(await runCalendarJobs(db, calendar)).toBe(2);
      expect(steps).toEqual(["upsert started", "upsert finished", "removed"]);
    });
  });
});
