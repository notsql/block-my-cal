import type { Database } from "@bmc/db";
import { job } from "@bmc/db/schema/job";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { CalendarClient } from "../../../src/connectors/google-calendar/client";
import {
  linkEventCalendar,
  runCalendarJobs,
} from "../../../src/connectors/google-calendar/service";
import type { OutlookClient } from "../../../src/connectors/outlook-calendar/client";
import {
  linkEventOutlook,
  runOutlookJobs,
} from "../../../src/connectors/outlook-calendar/service";
import type { VideoCallClient } from "../../../src/connectors/video/client";
import { VideoAccessError } from "../../../src/connectors/video/client";
import type { VideoKind } from "../../../src/connectors/video/video.service";
import { linkEventVideo } from "../../../src/connectors/video/video.service";
import { runVideoJobs } from "../../../src/connectors/video/video-call.service";
import { MAX_ATTEMPTS } from "../../../src/services/job.service";
import {
  acceptMeeting,
  sendMeetings,
} from "../../../src/services/meeting-status.service";
import {
  createTestDb,
  findJob,
  insertAccount,
  insertGuest,
  insertJob,
  WEB_URL,
} from "../../helpers/db";
import type { BookableEvent } from "../../helpers/guest";
import {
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

const MEET_URL = "https://meet.google.com/abc-mnop-xyz";
const TEAMS_URL = "https://teams.microsoft.com/l/meetup-join/abc";

const refused = new VideoAccessError("Refused access with 401");

describe("video call service", () => {
  let db: Database;
  let setUp: BookableEvent;
  const meet = vi.fn<VideoCallClient["create"]>();
  const teams = vi.fn<VideoCallClient["create"]>();
  const googleUpsert = vi.fn<CalendarClient["upsert"]>();
  const outlookUpsert = vi.fn<OutlookClient["upsert"]>();

  const request = () => ({
    eventId: setUp.eventId,
    userId: setUp.alice.id,
    now: NOW,
  });

  const linkVideo = async (kind: VideoKind) =>
    await linkEventVideo(db, { ...request(), kind });

  const runVideo = async () =>
    await runVideoJobs(db, {
      "google-meet": { create: meet },
      "microsoft-teams": { create: teams },
    });

  // As the server drains them.
  const runAll = async () => {
    await runVideo();
    await runCalendarJobs(db, { upsert: googleUpsert, remove: vi.fn() });
    await runOutlookJobs(db, { upsert: outlookUpsert, remove: vi.fn() });
  };

  const retryNow = async () => {
    await db
      .update(job)
      .set({ runAfter: new Date(0) })
      .where(eq(job.status, "pending"));
  };

  const acceptedMeeting = async () => {
    await submitAs(db, {
      slug: setUp.slug,
      email: "gina@example.com",
      teamIds: [setUp.techId],
      times: interviewsAt(slot("01:00")),
    });
    const guest = await lastEmailedGuest(db);
    const drafted = await meetingsOf(db, setUp.eventId);
    await sendMeetings(db, {
      eventId: setUp.eventId,
      meetingIds: drafted.map(({ id }) => id),
      sender: { userId: setUp.alice.id, memberId: setUp.host.id },
      now: NOW,
      webUrl: WEB_URL,
    });
    await acceptMeeting(db, { guestId: guest.id, now: NOW });

    return { guest, meetingId: drafted[0]?.id ?? "" };
  };

  const confirmations = async () =>
    (await emailsSent(db)).filter(({ subject }) =>
      subject.startsWith("Meeting confirmed")
    );

  const meetUrl = async () => (await db.query.meeting.findFirst())?.meetUrl;

  beforeEach(async () => {
    meet.mockReset().mockResolvedValue(MEET_URL);
    teams.mockReset().mockResolvedValue(TEAMS_URL);
    googleUpsert.mockReset().mockResolvedValue({ meetUrl: null });
    outlookUpsert.mockReset().mockResolvedValue({ eventId: "AAMk-1" });
    db = await createTestDb();
    setUp = await setUpBookableEvent(db, { name: "Committee interviews" });
    await insertAccount(db, {
      providerId: "google",
      scope:
        "https://www.googleapis.com/auth/calendar.events,https://www.googleapis.com/auth/meetings.space.created",
      user: setUp.alice,
    });
    await insertAccount(db, {
      providerId: "microsoft",
      scope: "Calendars.ReadWrite,OnlineMeetings.ReadWrite",
      user: setUp.alice,
    });
  });

  it.each([
    ["google-meet", MEET_URL],
    ["microsoft-teams", TEAMS_URL],
  ] as const)(
    "makes a %s call with no calendar, and emails its link",
    async (kind, url) => {
      await linkVideo(kind);
      await acceptedMeeting();
      expect(await confirmations()).toEqual([]);

      await runAll();

      expect(await meetUrl()).toBe(url);
      const sent = await confirmations();
      expect(sent.map(({ to }) => to)).toEqual([
        "gina@example.com",
        setUp.alice.email,
      ]);
      expect(sent[0]?.text).toContain(url);
      expect(googleUpsert).not.toHaveBeenCalled();
      expect(outlookUpsert).not.toHaveBeenCalled();
    }
  );

  it("queues who to confirm to by ID, then emails them by ID with replies to the organiser", async () => {
    await linkVideo("google-meet");
    const { guest, meetingId } = await acceptedMeeting();
    const confirm = [{ guestId: guest.id }, { memberId: setUp.host.id }];
    const queued = await db.query.job.findMany({
      where: { kind: "video.create" },
    });
    // Accepting also queues a call with nobody to confirm to.
    const confirming = queued
      .map(({ payload }) => payload as { confirm?: unknown })
      .filter((payload) => payload.confirm !== undefined);

    expect(confirming).toEqual([
      { eventId: setUp.eventId, meetingId, confirm },
    ]);

    await runVideo();

    expect((await emailRecipients(db)).slice(-2)).toEqual(
      confirm.map((who) => ({ ...who, replyToId: setUp.host.id }))
    );
  });

  describe("for a job queued before people were named by ID", () => {
    let guestId: string;

    beforeEach(async () => {
      await linkVideo("google-meet");
      const accepted = await acceptedMeeting();
      guestId = accepted.guest.id;
      // On the event, but not on this meeting.
      await insertGuest(db, {
        eventId: setUp.eventId,
        name: "Hal",
        email: "hal@example.com",
      });
      await db.delete(job);
      await insertJob(db, {
        kind: "video.create",
        payload: {
          eventId: setUp.eventId,
          meetingId: accepted.meetingId,
          confirm: [
            "gina@example.com",
            "gone@example.com",
            "hal@example.com",
            setUp.alice.email,
          ],
        },
      });
    });

    const expectConfirmedByEmail = async (text: string | null) => {
      const sent = await confirmations();

      expect(sent.map(({ to }) => to)).toEqual([
        "gina@example.com",
        setUp.alice.email,
      ]);
      expect(await emailRecipients(db)).toEqual([
        { guestId, replyToId: setUp.host.id },
        { memberId: setUp.host.id, replyToId: setUp.host.id },
      ]);

      if (text !== null) {
        expect(sent[0]?.text).toContain(text);
      }
    };

    it("makes the call and emails those still on the meeting", async () => {
      await runVideo();

      expect(meet).toHaveBeenCalledOnce();
      expect(await meetUrl()).toBe(MEET_URL);
      await expectConfirmedByEmail(MEET_URL);
      expect(
        await db.query.job.findMany({ where: { kind: "video.create" } })
      ).toEqual([]);
    });

    it("emails those still on the meeting when access is refused", async () => {
      meet.mockRejectedValue(refused);

      await runVideo();

      await expectConfirmedByEmail(null);
    });
  });

  it("makes each meeting's call once", async () => {
    await linkVideo("google-meet");
    await acceptedMeeting();
    await runAll();

    await linkVideo("google-meet");
    await runAll();

    expect(meet).toHaveBeenCalledOnce();
  });

  it("makes no call before a guest accepts", async () => {
    await submitAs(db, {
      slug: setUp.slug,
      email: "gina@example.com",
      teamIds: [setUp.techId],
      times: interviewsAt(slot("01:00")),
    });

    await linkVideo("google-meet");
    await runAll();

    expect(meet).not.toHaveBeenCalled();
  });

  it("puts a Meet link on Outlook", async () => {
    await linkVideo("google-meet");
    await linkEventOutlook(db, request());
    await acceptedMeeting();

    await runAll();

    expect(outlookUpsert).toHaveBeenCalledOnce();
    expect(outlookUpsert.mock.calls[0]?.[1].location).toBe(MEET_URL);
    expect(await confirmations()).toEqual([]);
  });

  it("puts a Teams link on Google Calendar, which then adds no Meet link", async () => {
    await linkEventCalendar(db, request());
    await linkVideo("microsoft-teams");
    await acceptedMeeting();

    await runAll();

    expect(googleUpsert).toHaveBeenCalledOnce();
    expect(googleUpsert.mock.calls[0]?.[1]).toMatchObject({
      location: TEAMS_URL,
      online: false,
    });
    expect(await meetUrl()).toBe(TEAMS_URL);
  });

  it("holds the invites until the call is made", async () => {
    await linkVideo("google-meet");
    await linkEventOutlook(db, request());
    await acceptedMeeting();
    meet.mockRejectedValueOnce(new Error("[video] Google answered 500"));

    await runAll();
    expect(outlookUpsert).not.toHaveBeenCalled();

    await retryNow();
    await runAll();
    expect(outlookUpsert).toHaveBeenCalledOnce();
    expect(outlookUpsert.mock.calls[0]?.[1].location).toBe(MEET_URL);
  });

  it("invites without a link once access is refused, marking the service", async () => {
    await linkVideo("google-meet");
    await linkEventOutlook(db, request());
    await acceptedMeeting();
    meet.mockRejectedValue(refused);

    await runAll();

    expect(outlookUpsert).toHaveBeenCalledOnce();
    expect(outlookUpsert.mock.calls[0]?.[1].location).toBeNull();
    expect(
      await db.query.eventConnection.findFirst({
        where: { kind: "google-meet" },
      })
    ).toMatchObject({ brokenAt: expect.any(Date) });
  });

  it("emails without a link once access is refused, and only once", async () => {
    await linkVideo("google-meet");
    await acceptedMeeting();
    meet.mockRejectedValue(refused);

    await runAll();
    await retryNow();
    await runAll();

    expect(await confirmations()).toHaveLength(2);
  });

  it("invites without a link once out of tries", async () => {
    await linkVideo("google-meet");
    await linkEventOutlook(db, request());
    await acceptedMeeting();
    meet.mockRejectedValue(new Error("[video] Google answered 500"));

    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
      // biome-ignore lint/performance/noAwaitInLoops: each try follows the last.
      await runAll();
      await retryNow();
    }

    expect(outlookUpsert).toHaveBeenCalledOnce();
  });

  it("does not hold back changes to a meeting already on the calendar", async () => {
    await linkEventOutlook(db, request());
    await acceptedMeeting();
    await runAll();
    await linkVideo("google-meet");
    meet.mockRejectedValue(new Error("[video] Google answered 500"));

    await runAll();

    expect(outlookUpsert).toHaveBeenCalledTimes(2);
  });

  it("still invites from a calendar connected after the call ran out of tries", async () => {
    await linkVideo("google-meet");
    await acceptedMeeting();
    meet.mockRejectedValue(new Error("[video] Google answered 500"));
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
      // biome-ignore lint/performance/noAwaitInLoops: each try follows the last.
      await runAll();
      await retryNow();
    }
    meet.mockResolvedValue(MEET_URL);

    await linkEventOutlook(db, request());
    await runAll();

    expect(outlookUpsert).toHaveBeenCalledOnce();
    expect(outlookUpsert.mock.calls[0]?.[1].location).toBe(MEET_URL);
  });

  it("makes the missing calls once the service is reconnected", async () => {
    await linkVideo("google-meet");
    await acceptedMeeting();
    meet.mockRejectedValue(refused);
    await runAll();
    meet.mockResolvedValue(MEET_URL);

    await linkVideo("google-meet");
    await runAll();

    expect(await meetUrl()).toBe(MEET_URL);
  });

  it("tells how many jobs it claimed, failed ones included", async () => {
    await linkVideo("google-meet");
    await acceptedMeeting();
    const [accepted] = await meetingsOf(db, setUp.eventId);
    await db.delete(job);
    await insertJob(db, {
      kind: "video.create",
      payload: { eventId: setUp.eventId, meetingId: accepted?.id },
    });
    await insertJob(db, { kind: "video.create", payload: {} });
    meet.mockRejectedValue(new Error("[video] Google answered 500"));

    expect(await runVideo()).toBe(2);
    expect(await runVideo()).toBe(0);
  });

  it("holds back a call while another for its meeting is being made, not other meetings'", async () => {
    const callFor = (meetingId: string) => ({
      kind: "video.create" as const,
      payload: { eventId: setUp.eventId, meetingId },
    });
    await insertJob(db, { ...callFor("mtg_1"), status: "running" });
    const held = await insertJob(db, callFor("mtg_1"));
    const other = await insertJob(db, callFor("mtg_2"));

    expect(await runVideo()).toBe(1);
    expect(await findJob(db, held.id)).toEqual(held);
    expect(await findJob(db, other.id)).toBeUndefined();
  });
});
