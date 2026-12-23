import type { Database } from "@bmc/db";
import { job } from "@bmc/db/schema/job";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { CalendarClient } from "../../../src/connectors/google-calendar/client";
import {
  linkEventCalendar,
  runCalendarJobs,
} from "../../../src/connectors/google-calendar/service";
import type { OutlookClient } from "../../../src/connectors/outlook-calendar/client";
import { OutlookAccessError } from "../../../src/connectors/outlook-calendar/client";
import {
  linkEventOutlook,
  runOutlookJobs,
} from "../../../src/connectors/outlook-calendar/service";
import {
  findConnectionRow,
  setAccountBroken,
  unlinkConnection,
} from "../../../src/services/connection.service";
import { clearHost } from "../../../src/services/meeting-edit.service";
import {
  acceptMeeting,
  cancelMeeting,
  deleteEventAndMeetings,
  sendMeetings,
} from "../../../src/services/meeting-status.service";
import type { TestUser } from "../../helpers/db";
import {
  calendarEventOf,
  createTestDb,
  createUser,
  findJob,
  insertAccount,
  insertJob,
  WEB_URL,
} from "../../helpers/db";
import type { BookableEvent } from "../../helpers/guest";
import {
  emailsSent,
  lastEmailedGuest,
  meetingsOf,
  NOW,
  setUpBookableEvent,
  slot,
  submitAs,
} from "../../helpers/guest";

const OUTLOOK_SCOPE = "Calendars.ReadWrite";
const MEET_URL = "https://meet.google.com/abc-defg-hij";
const CONFIRMED = "Meeting confirmed for Committee interviews";

const fakeOutlook = () => ({
  upsert: vi.fn<OutlookClient["upsert"]>(() =>
    Promise.resolve({ eventId: "AAMk-1" })
  ),
  remove: vi.fn<OutlookClient["remove"]>(() => Promise.resolve()),
});

const fakeGoogle = () => ({
  upsert: vi.fn<CalendarClient["upsert"]>(() =>
    Promise.resolve({ meetUrl: MEET_URL })
  ),
  remove: vi.fn<CalendarClient["remove"]>(() => Promise.resolve()),
});

describe("outlook service", () => {
  let db: Database;
  let setUp: BookableEvent;
  let alice: TestUser;
  let eventId: string;
  let accountId: string;
  let outlook: ReturnType<typeof fakeOutlook>;

  const outlookJobs = async () =>
    await db.query.job.findMany({
      where: { kind: { in: ["outlook.upsert", "outlook.cancel"] } },
      orderBy: { createdAt: "asc" },
    });

  const meetingRow = async (meetingId: string) =>
    await db.query.meeting.findFirst({ where: { id: meetingId } });

  const link = async () => {
    await linkEventOutlook(db, { eventId, userId: alice.id, now: NOW });
  };

  // Books Gina at 01:00Z with Alice on the panel, then sends the meeting.
  const sentMeeting = async () => {
    await submitAs(db, {
      slug: setUp.slug,
      email: "gina@example.com",
      teamIds: [setUp.techId],
      slotStarts: [slot("01:00")],
    });
    const guest = await lastEmailedGuest(db);
    const [drafted] = await meetingsOf(db, eventId);

    if (!drafted) {
      throw new Error("No meeting was drafted");
    }

    await sendMeetings(db, {
      eventId,
      meetingIds: [drafted.id],
      sender: { userId: alice.id, email: alice.email },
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

  const confirmations = async () =>
    (await emailsSent(db))
      .filter(({ subject }) => subject === CONFIRMED)
      .map(({ to }) => to);

  beforeEach(async () => {
    db = await createTestDb();
    setUp = await setUpBookableEvent(db, {
      name: "Committee interviews",
      video: "google_meet",
    });
    ({ alice, eventId } = setUp);
    accountId = (
      await insertAccount(db, {
        providerId: "microsoft",
        scope: `openid,profile,email,User.Read,offline_access,${OUTLOOK_SCOPE}`,
        user: alice,
      })
    ).id;
    outlook = fakeOutlook();
  });

  it("refuses an organiser who has not linked an Outlook calendar", async () => {
    const carol = await createUser(db, "carol");
    await insertAccount(db, {
      providerId: "google",
      scope: "https://www.googleapis.com/auth/calendar.events",
      user: carol,
    });

    await expect(
      linkEventOutlook(db, { eventId, userId: carol.id, now: NOW })
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
  });

  it("puts an accepted meeting on Outlook with its panel and guests, making no call", async () => {
    await link();
    const { meetingId } = await acceptedMeeting();

    await runOutlookJobs(db, outlook);

    expect(outlook.upsert).toHaveBeenCalledExactlyOnceWith(
      { id: accountId, userId: alice.id },
      expect.objectContaining({
        eventId: null,
        transactionId: meetingId,
        summary: "Committee interviews: Gina",
        startsAt: slot("01:00"),
        endsAt: slot("01:30"),
        attendees: [alice.email, "gina@example.com"],
      })
    );
    expect(await calendarEventOf(db, meetingId, "outlook-calendar")).toBe(
      "AAMk-1"
    );
    expect((await meetingRow(meetingId))?.meetUrl).toBeNull();
    expect((await outlookJobs()).map(({ status }) => status)).toEqual(["done"]);
  });

  it("lets Outlook invite everyone instead of emailing a confirmation", async () => {
    await link();
    const { guest } = await sentMeeting();
    const before = await emailsSent(db);

    await acceptMeeting(db, { guestId: guest.id, now: NOW });

    expect(await emailsSent(db)).toEqual(before);
    expect(await outlookJobs()).toHaveLength(1);
  });

  it("updates the Outlook event it made when the panel changes", async () => {
    await link();
    const { meetingId } = await acceptedMeeting();
    await runOutlookJobs(db, outlook);

    await clearHost(db, {
      eventId,
      meetingId,
      memberId: setUp.host.id,
      replyTo: alice.email,
    });
    await runOutlookJobs(db, outlook);

    expect(outlook.upsert).toHaveBeenCalledTimes(2);
    expect(outlook.upsert.mock.calls[1]?.[1]).toMatchObject({
      eventId: "AAMk-1",
      attendees: ["gina@example.com"],
    });
  });

  it("removes a cancelled meeting from Outlook", async () => {
    await link();
    const { meetingId } = await acceptedMeeting();
    await runOutlookJobs(db, outlook);

    await cancelMeeting(db, { eventId, meetingId, replyTo: alice.email });
    await runOutlookJobs(db, outlook);

    expect(outlook.remove).toHaveBeenCalledExactlyOnceWith(
      { id: accountId, userId: alice.id },
      "AAMk-1"
    );
    expect(await calendarEventOf(db, meetingId, "outlook-calendar")).toBeNull();
    expect((await meetingRow(meetingId))?.meetUrl).toBeNull();
  });

  it("removes a deleted event's meetings from Outlook", async () => {
    await link();
    await acceptedMeeting();
    await runOutlookJobs(db, outlook);

    await deleteEventAndMeetings(db, {
      eventId,
      replyTo: alice.email,
      now: NOW,
    });
    await runOutlookJobs(db, outlook);

    expect(outlook.remove).toHaveBeenCalledExactlyOnceWith(
      { id: accountId, userId: alice.id },
      "AAMk-1"
    );
  });

  it("does nothing once Outlook is unlinked", async () => {
    await link();
    await acceptedMeeting();
    await unlinkConnection(db, eventId, "outlook-calendar");

    await runOutlookJobs(db, outlook);

    expect(outlook.upsert).not.toHaveBeenCalled();
  });

  it("marks the link broken when Microsoft refuses access, and emails the confirmation once", async () => {
    await link();
    await acceptedMeeting();
    outlook.upsert.mockRejectedValue(
      new OutlookAccessError("Microsoft refused access with 401")
    );

    await runOutlookJobs(db, outlook);
    await db.update(job).set({ runAfter: new Date(0) });
    await runOutlookJobs(db, outlook);

    expect(
      (await findConnectionRow(db, eventId, "outlook-calendar"))?.brokenAt
    ).toBeInstanceOf(Date);
    expect(await confirmations()).toEqual(["gina@example.com", alice.email]);
  });

  it("clears the broken mark once Microsoft accepts access again", async () => {
    await link();
    await acceptedMeeting();
    await setAccountBroken(db, "outlook-calendar", accountId, NOW);

    await runOutlookJobs(db, outlook);

    expect(
      (await findConnectionRow(db, eventId, "outlook-calendar"))?.brokenAt
    ).toBeNull();
  });

  it("linking puts the meetings already accepted on Outlook", async () => {
    await acceptedMeeting();

    await link();
    await runOutlookJobs(db, outlook);

    expect(outlook.upsert).toHaveBeenCalledOnce();
  });

  describe("beside Google Calendar", () => {
    let google: ReturnType<typeof fakeGoogle>;
    let googleAccountId: string;

    // As the server drains them.
    const runBoth = async () => {
      await runCalendarJobs(db, google);
      await runOutlookJobs(db, outlook);
    };

    beforeEach(async () => {
      googleAccountId = (
        await insertAccount(db, {
          providerId: "google",
          scope: "https://www.googleapis.com/auth/calendar.events",
          user: alice,
        })
      ).id;
      google = fakeGoogle();
      await linkEventCalendar(db, { eventId, userId: alice.id, now: NOW });
      await link();
    });

    it("shows the Meet link Google Calendar makes on Outlook too", async () => {
      const { meetingId } = await acceptedMeeting();

      await runBoth();

      expect(google.upsert).toHaveBeenCalledOnce();
      expect(google.upsert.mock.calls[0]?.[1].online).toBe(true);
      expect(outlook.upsert).toHaveBeenCalledOnce();
      expect(outlook.upsert.mock.calls[0]?.[1]).toMatchObject({
        location: MEET_URL,
      });
      expect(await meetingRow(meetingId)).toMatchObject({
        meetUrl: MEET_URL,
      });
    });

    it("invites everyone from the calendar linked first only", async () => {
      await acceptedMeeting();

      await runBoth();

      expect(google.upsert.mock.calls[0]?.[1].attendees).toEqual([
        alice.email,
        "gina@example.com",
      ]);
      expect(outlook.upsert.mock.calls[0]?.[1].attendees).toEqual([]);
    });

    it("sends no confirmation email when only the copy fails", async () => {
      await acceptedMeeting();
      outlook.upsert.mockRejectedValue(
        new OutlookAccessError("Microsoft refused access with 401")
      );

      await runBoth();

      expect(await confirmations()).toEqual([]);
    });

    it("emails the confirmation while the calendar that invites is broken", async () => {
      await setAccountBroken(db, "google-calendar", googleAccountId, NOW);
      const { guest } = await sentMeeting();

      await acceptMeeting(db, { guestId: guest.id, now: NOW });

      expect(await confirmations()).toEqual(["gina@example.com", alice.email]);
    });
  });

  it("reads the event's connections once per sync", async () => {
    await link();
    await acceptedMeeting();
    const reads = [
      vi.spyOn(db.query.eventConnection, "findFirst"),
      vi.spyOn(db.query.eventConnection, "findMany"),
    ];

    await runOutlookJobs(db, outlook);

    expect(outlook.upsert).toHaveBeenCalledOnce();
    expect(reads.flatMap((read) => read.mock.calls)).toHaveLength(1);
  });

  describe("claiming jobs", () => {
    const removalOf = (outlookEventId: string) => ({
      kind: "outlook.cancel" as const,
      payload: { accountId, eventId: outlookEventId },
    });

    it("tells how many jobs it claimed, failed ones included", async () => {
      await insertJob(db, removalOf("AAMk-1"));
      await insertJob(db, removalOf("AAMk-2"));
      outlook.remove.mockRejectedValueOnce(new Error("Microsoft answered 500"));

      expect(await runOutlookJobs(db, outlook)).toBe(2);
      expect(await runOutlookJobs(db, outlook)).toBe(0);
    });

    it("holds back a sync while another of its meeting is running", async () => {
      const payload = { eventId, meetingId: "mtg_1" };
      await insertJob(db, {
        kind: "outlook.upsert",
        payload,
        status: "running",
      });
      const held = await insertJob(db, { kind: "outlook.upsert", payload });

      expect(await runOutlookJobs(db, outlook)).toBe(0);
      expect(await findJob(db, held.id)).toEqual(held);
    });

    it("holds back a removal while another of its Outlook event is running, not others", async () => {
      await insertJob(db, { ...removalOf("AAMk-1"), status: "running" });
      const held = await insertJob(db, removalOf("AAMk-1"));
      await insertJob(db, removalOf("AAMk-2"));

      expect(await runOutlookJobs(db, outlook)).toBe(1);
      expect(outlook.remove).toHaveBeenCalledExactlyOnceWith(
        { id: accountId, userId: alice.id },
        "AAMk-2"
      );
      expect(await findJob(db, held.id)).toEqual(held);
    });

    it("does not wait for the meeting's Google Calendar sync", async () => {
      await link();
      const { meetingId } = await acceptedMeeting();
      await insertJob(db, {
        kind: "calendar.upsert",
        payload: { eventId, meetingId },
        status: "running",
      });

      expect(await runOutlookJobs(db, outlook)).toBe(1);
      expect(outlook.upsert).toHaveBeenCalledOnce();
    });
  });
});
