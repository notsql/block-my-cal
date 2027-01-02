import type { Database } from "@bmc/db";
import { account } from "@bmc/db/schema/auth";
import { job } from "@bmc/db/schema/job";
import type { VideoProvider } from "@bmc/models/video";
import { eventVideoSchema } from "@bmc/models/video";
import { beforeEach, describe, expect, it } from "vitest";

import { linkEventCalendar } from "../../../src/connectors/google-calendar/service";
import { linkEventOutlook } from "../../../src/connectors/outlook-calendar/service";
import type { VideoKind } from "../../../src/connectors/video/video.service";
import {
  linkEventVideo,
  updateEventVideo,
} from "../../../src/connectors/video/video.service";
import {
  acceptMeeting,
  sendMeetings,
} from "../../../src/services/meeting-status.service";
import {
  createTestDb,
  idTokenWith,
  insertAccount,
  WEB_URL,
} from "../../helpers/db";
import type { BookableEvent } from "../../helpers/guest";
import {
  emailsSent,
  interviewsAt,
  lastEmailedGuest,
  meetingsOf,
  NOW,
  setUpBookableEvent,
  slot,
  submitAs,
} from "../../helpers/guest";

const ZOOM_URL = "https://zoom.us/j/123";

describe("eventVideoSchema", () => {
  it.each([
    ["no link", null],
    ["a link that is not https", "http://zoom.us/j/123"],
    ["a script", "javascript:alert(1)"],
  ])("refuses the organiser's own link with %s", (_case, videoUrl) => {
    expect(
      eventVideoSchema.safeParse({ video: "custom", videoUrl }).success
    ).toBe(false);
  });

  it("refuses a link beside a call notcal makes", () => {
    expect(
      eventVideoSchema.safeParse({ video: "google_meet", videoUrl: ZOOM_URL })
        .success
    ).toBe(false);
  });
});

describe("video service", () => {
  let db: Database;
  let setUp: BookableEvent;

  const linkGoogle = async () =>
    await linkEventCalendar(db, {
      eventId: setUp.eventId,
      userId: setUp.alice.id,
      now: NOW,
    });

  const linkOutlook = async () =>
    await linkEventOutlook(db, {
      eventId: setUp.eventId,
      userId: setUp.alice.id,
      now: NOW,
    });

  const linkVideo = async (kind: VideoKind) =>
    await linkEventVideo(db, {
      eventId: setUp.eventId,
      kind,
      userId: setUp.alice.id,
      now: NOW,
    });

  const choose = async (video: VideoProvider, videoUrl: string | null = null) =>
    await updateEventVideo(db, {
      eventId: setUp.eventId,
      now: NOW,
      video,
      videoUrl,
    });

  const chosen = async () =>
    (await db.query.event.findFirst({ where: { id: setUp.eventId } }))?.video;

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
  };

  beforeEach(async () => {
    db = await createTestDb();
    setUp = await setUpBookableEvent(db);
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

  it("starts an event with no call", async () => {
    expect(await chosen()).toBe("none");
  });

  it("uses the call service once it is connected", async () => {
    await linkVideo("microsoft-teams");

    expect(await chosen()).toBe("microsoft_teams");
  });

  it("keeps the organiser's choice when a service is only reconnected", async () => {
    await linkVideo("microsoft-teams");
    await choose("custom", ZOOM_URL);

    await linkVideo("microsoft-teams");

    expect(await chosen()).toBe("custom");
  });

  it("leaves the choice alone when a calendar is linked", async () => {
    await choose("custom", ZOOM_URL);
    await linkOutlook();

    expect(await chosen()).toBe("custom");
  });

  it.each(["google_meet", "microsoft_teams"] as const)(
    "refuses %s before anything can make its calls",
    async (video) => {
      await linkOutlook();

      await expect(choose(video)).rejects.toMatchObject({
        code: "BAD_REQUEST",
      });
    }
  );

  it("allows Meet with Google Calendar alone, which makes its own links", async () => {
    await linkGoogle();
    await choose("none");

    await choose("google_meet");

    expect(await chosen()).toBe("google_meet");
  });

  it("refuses Teams from a personal Microsoft account", async () => {
    await db.delete(account);
    await insertAccount(db, {
      providerId: "microsoft",
      scope: "OnlineMeetings.ReadWrite",
      user: setUp.alice,
      idToken: idTokenWith({ tid: "9188040d-6c67-4c5b-b112-36a304b66dad" }),
    });

    await expect(linkVideo("microsoft-teams")).rejects.toMatchObject({
      code: "BAD_REQUEST",
      message: expect.stringContaining("work or school account"),
    });
  });

  it("brings every linked calendar up to date when the choice changes", async () => {
    await linkGoogle();
    await linkOutlook();
    await acceptedMeeting();
    await db.delete(job);

    await choose("custom", ZOOM_URL);

    const queued = await db.query.job.findMany();
    expect(queued.map(({ kind }) => kind).toSorted()).toEqual([
      "calendar.upsert",
      "outlook.upsert",
    ]);
  });

  it("queues nothing when the choice stays the same", async () => {
    await linkGoogle();
    await choose("google_meet");
    await acceptedMeeting();
    await db.delete(job);

    await choose("google_meet");

    expect(await db.query.job.findMany()).toEqual([]);
  });

  it("puts the organiser's own link in the confirmation email", async () => {
    await choose("custom", ZOOM_URL);

    await acceptedMeeting();

    const confirmed = (await emailsSent(db)).filter(({ subject }) =>
      subject.startsWith("Meeting confirmed")
    );
    expect(confirmed).toHaveLength(2);
    expect(confirmed[0]?.text).toContain(ZOOM_URL);
  });
});
