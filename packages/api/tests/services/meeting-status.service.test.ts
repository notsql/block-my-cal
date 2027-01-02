import type { Database } from "@bmc/db";
import type { NewEvent } from "@bmc/db/schema/event";
import { event } from "@bmc/db/schema/event";
import type { EventMember } from "@bmc/db/schema/event-member";
import type { Guest } from "@bmc/db/schema/guest";
import { meeting } from "@bmc/db/schema/meeting";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { EmailSender } from "../../src/emails/email";
import { runEmailJobs } from "../../src/services/email-job.service";
import {
  findGuest,
  findGuestIdentityByToken,
} from "../../src/services/guest.service";
import {
  acceptMeeting,
  cancelMeeting,
  deleteEventAndMeetings,
  releaseGuest,
  sendMeetings,
} from "../../src/services/meeting-status.service";
import type { TestUser } from "../helpers/db";
import {
  createTestDb,
  insertEvent,
  insertMeeting,
  WEB_URL,
} from "../helpers/db";
import {
  emailRecipients,
  emailsSent,
  interviewsAt,
  lastEmailedGuest,
  lastEmailedToken,
  meetingsOf,
  NOW,
  setUpBookableEvent,
  slot,
  submitAs,
  TOKEN_IN_LINK,
} from "../helpers/guest";

describe("meeting status service", () => {
  let db: Database;
  let alice: TestUser;
  let eventId: string;
  let slug: string;
  let techId: string;
  let host: EventMember;

  const setUp = async (values: Partial<NewEvent> = {}) => {
    ({ alice, eventId, slug, techId, host } = await setUpBookableEvent(
      db,
      values
    ));
  };

  // Books a guest at 01:00Z, which drafts a meeting with Alice on the panel.
  const draftFor = async (
    email = "gina@example.com"
  ): Promise<{ guest: Guest; meetingId: string }> => {
    await submitAs(db, {
      slug,
      email,
      teamIds: [techId],
      times: interviewsAt(slot("01:00")),
    });
    const guest = await lastEmailedGuest(db);
    const [drafted] = await meetingsOf(db, eventId);

    if (!drafted) {
      throw new Error("No meeting was drafted");
    }

    return { guest, meetingId: drafted.id };
  };

  const send = async (meetingIds: string[]) =>
    await sendMeetings(db, {
      eventId,
      meetingIds,
      sender: { userId: alice.id, memberId: host.id },
      now: NOW,
      webUrl: WEB_URL,
    });

  const statusOf = async (guestId: string) =>
    (await findGuest(db, guestId))?.status;

  const emailsAfter = async (count: number) =>
    (await emailsSent(db)).slice(count);

  const recipientsAfter = async (count: number) =>
    (await emailRecipients(db)).slice(count);

  beforeEach(async () => {
    db = await createTestDb();
    await setUp();
  });

  describe("sendMeetings", () => {
    it("sends a draft, emailing the guest a new link and the panel", async () => {
      const { guest, meetingId } = await draftFor();
      const before = (await emailsSent(db)).length;

      const [sent] = await send([meetingId]);

      expect(sent).toMatchObject({
        id: meetingId,
        status: "sent",
        sentAt: NOW,
        hosts: [{ memberId: host.id, email: alice.email }],
        guests: [{ id: guest.id, email: "gina@example.com", acceptedAt: null }],
      });
      expect(await statusOf(guest.id)).toBe("sent");
      expect(
        (await emailsAfter(before)).map(({ to, subject }) => ({ to, subject }))
      ).toEqual([
        {
          to: "gina@example.com",
          subject: "Your meeting for Committee interviews",
        },
        {
          to: alice.email,
          subject: "You have been scheduled for Committee interviews",
        },
      ]);
      expect(await recipientsAfter(before)).toEqual([
        { guestId: guest.id, replyToId: host.id },
        { memberId: host.id, replyToId: host.id },
      ]);
    });

    it("gives the guest a new link and retires the old one", async () => {
      const { guest, meetingId } = await draftFor();
      const oldToken = await lastEmailedToken(db);
      const before = (await emailsSent(db)).length;

      await send([meetingId]);

      const [guestEmail] = await emailsAfter(before);
      const newToken = guestEmail?.text.match(TOKEN_IN_LINK)?.groups?.token;

      expect(await findGuestIdentityByToken(db, oldToken)).toBeUndefined();
      expect((await findGuestIdentityByToken(db, newToken ?? ""))?.id).toBe(
        guest.id
      );
    });

    it("shows the meeting's time in the event's time zone", async () => {
      const { meetingId } = await draftFor();
      const before = (await emailsSent(db)).length;

      await send([meetingId]);

      const [guestEmail] = await emailsAfter(before);

      expect(guestEmail?.text).toContain("11/01/2027, 09:00 to 09:30");
    });

    it("refuses a meeting that has already been sent", async () => {
      const { meetingId } = await draftFor();
      await send([meetingId]);

      await expect(send([meetingId])).rejects.toMatchObject({
        code: "CONFLICT",
      });
    });

    it("refuses a meeting that needs attention", async () => {
      const { meetingId } = await draftFor();
      await db.update(meeting).set({ needsAttention: true });

      await expect(send([meetingId])).rejects.toMatchObject({
        code: "CONFLICT",
      });
    });

    it("cannot reach a meeting of another event", async () => {
      const other = await insertEvent(db);
      const stranger = await insertMeeting(db, {
        eventId: other.id,
        startsAt: "2027-01-11T01:00:00Z",
        endsAt: "2027-01-11T01:30:00Z",
      });

      await expect(send([stranger.id])).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
    });
  });

  describe("cancelMeeting", () => {
    it("cancels a sent meeting, telling the guest and the panel", async () => {
      const { guest, meetingId } = await draftFor();
      await send([meetingId]);
      const before = (await emailsSent(db)).length;

      const cancelled = await cancelMeeting(db, {
        eventId,
        meetingId,
        replyToId: host.id,
      });

      expect(cancelled.status).toBe("cancelled");
      expect(await statusOf(guest.id)).toBe("cancelled");
      expect((await emailsAfter(before)).map(({ to }) => to)).toEqual([
        "gina@example.com",
        alice.email,
      ]);
      expect(await recipientsAfter(before)).toEqual([
        { guestId: guest.id, replyToId: host.id },
        { memberId: host.id, replyToId: host.id },
      ]);
    });

    it("cancels a draft, telling only the guest", async () => {
      const { guest, meetingId } = await draftFor();
      const before = (await emailsSent(db)).length;

      await cancelMeeting(db, { eventId, meetingId, replyToId: host.id });

      expect(await statusOf(guest.id)).toBe("cancelled");
      expect((await emailsAfter(before)).map(({ to }) => to)).toEqual([
        "gina@example.com",
      ]);
    });

    it("refuses a meeting already cancelled", async () => {
      const { meetingId } = await draftFor();
      await cancelMeeting(db, { eventId, meetingId, replyToId: host.id });

      await expect(
        cancelMeeting(db, { eventId, meetingId, replyToId: host.id })
      ).rejects.toMatchObject({ code: "CONFLICT" });
    });
  });

  describe("releaseGuest", () => {
    it("frees the guest to choose again with a new link", async () => {
      const { guest, meetingId } = await draftFor();
      await send([meetingId]);
      const before = (await emailsSent(db)).length;

      await releaseGuest(db, {
        eventId,
        meetingId,
        guestId: guest.id,
        replyToId: host.id,
        webUrl: WEB_URL,
      });

      expect(await statusOf(guest.id)).toBe("unassigned");
      expect((await lastEmailedGuest(db)).id).toBe(guest.id);
      expect(
        (await emailsAfter(before)).map(({ to, subject }) => ({ to, subject }))
      ).toEqual([
        {
          to: alice.email,
          subject: "Meeting cancelled for Committee interviews",
        },
        {
          to: "gina@example.com",
          subject: "Choose a new time for Committee interviews",
        },
      ]);
      expect(await recipientsAfter(before)).toEqual([
        { memberId: host.id, replyToId: host.id },
        { guestId: guest.id, replyToId: host.id },
      ]);
    });

    it("cancels the sent meeting it leaves empty", async () => {
      const { guest, meetingId } = await draftFor();
      await send([meetingId]);

      await releaseGuest(db, {
        eventId,
        meetingId,
        guestId: guest.id,
        replyToId: host.id,
        webUrl: WEB_URL,
      });

      expect((await meetingsOf(db, eventId))[0]?.status).toBe("cancelled");
    });

    it("deletes the draft it leaves empty", async () => {
      const { guest, meetingId } = await draftFor();

      await releaseGuest(db, {
        eventId,
        meetingId,
        guestId: guest.id,
        replyToId: host.id,
        webUrl: WEB_URL,
      });

      expect(await meetingsOf(db, eventId)).toEqual([]);
    });

    it("keeps a group meeting other guests are still in", async () => {
      await db.update(event).set({ groupCap: 2 });
      const { guest, meetingId } = await draftFor("first@example.com");
      await draftFor("second@example.com");

      await releaseGuest(db, {
        eventId,
        meetingId,
        guestId: guest.id,
        replyToId: host.id,
        webUrl: WEB_URL,
      });

      const [kept] = await meetingsOf(db, eventId);

      expect(kept?.status).toBe("draft");
      expect(kept?.meetingGuests).toHaveLength(1);
    });

    it("cannot reach a meeting of another event", async () => {
      const { guest } = await draftFor();
      const other = await insertEvent(db);
      const stranger = await insertMeeting(db, {
        eventId: other.id,
        startsAt: "2027-01-11T01:00:00Z",
        endsAt: "2027-01-11T01:30:00Z",
      });

      await expect(
        releaseGuest(db, {
          eventId,
          meetingId: stranger.id,
          guestId: guest.id,
          replyToId: host.id,
          webUrl: WEB_URL,
        })
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });

  describe("acceptMeeting", () => {
    it("accepts the guest's sent meeting and confirms it to guest and panel", async () => {
      const { guest, meetingId } = await draftFor();
      await send([meetingId]);
      const before = (await emailsSent(db)).length;

      const booking = await acceptMeeting(db, { guestId: guest.id, now: NOW });

      expect(booking.status).toBe("accepted");
      expect(
        (await emailsAfter(before)).map(({ to, subject }) => ({ to, subject }))
      ).toEqual([
        {
          to: "gina@example.com",
          subject: "Meeting confirmed for Committee interviews",
        },
        {
          to: alice.email,
          subject: "Meeting confirmed for Committee interviews",
        },
      ]);
      expect(await recipientsAfter(before)).toEqual([
        { guestId: guest.id, replyToId: host.id },
        { memberId: host.id, replyToId: host.id },
      ]);
    });

    it("does nothing more when accepted twice", async () => {
      const { guest, meetingId } = await draftFor();
      await send([meetingId]);
      await acceptMeeting(db, { guestId: guest.id, now: NOW });
      const before = (await emailsSent(db)).length;

      const booking = await acceptMeeting(db, { guestId: guest.id, now: NOW });

      expect(booking.status).toBe("accepted");
      expect(await emailsAfter(before)).toEqual([]);
    });

    it("refuses a guest whose meeting has not been sent", async () => {
      const { guest } = await draftFor();

      await expect(
        acceptMeeting(db, { guestId: guest.id, now: NOW })
      ).rejects.toMatchObject({ code: "CONFLICT" });
    });
  });

  describe("deleteEventAndMeetings", () => {
    it("tells the guests and panels of sent meetings, then deletes everything", async () => {
      const { meetingId } = await draftFor();
      await send([meetingId]);
      const before = (await emailsSent(db)).length;

      await deleteEventAndMeetings(db, {
        eventId,
        replyTo: alice.email,
        now: NOW,
      });

      expect(
        (await emailsAfter(before)).map(({ to, subject }) => ({ to, subject }))
      ).toEqual(
        ["gina@example.com", alice.email].map((to) => ({
          to,
          subject: "Meeting cancelled for Committee interviews",
        }))
      );
      expect(await recipientsAfter(before)).toEqual(
        ["gina@example.com", alice.email].map((to) => ({
          to,
          replyTo: alice.email,
        }))
      );
      expect(await db.query.event.findMany()).toEqual([]);
      expect(await db.query.guest.findMany()).toEqual([]);
    });

    it("delivers the cancellations, and none of the event's emails still waiting", async () => {
      const { meetingId } = await draftFor();
      await send([meetingId]);
      await deleteEventAndMeetings(db, {
        eventId,
        replyTo: alice.email,
        now: NOW,
      });
      const deliver = vi.fn<EmailSender>(() => Promise.resolve());

      // One email from booking, two from sending and two now.
      expect(await runEmailJobs(db, deliver)).toBe(5);

      expect(
        deliver.mock.calls.map(([{ to, replyTo, subject }]) => ({
          to,
          replyTo,
          subject,
        }))
      ).toEqual(
        ["gina@example.com", alice.email].map((to) => ({
          to,
          replyTo: alice.email,
          subject: "Meeting cancelled for Committee interviews",
        }))
      );
      expect(await db.query.job.findMany()).toEqual([]);
    });

    it("says nothing about drafts or meetings that have ended", async () => {
      const { meetingId } = await draftFor();
      await send([meetingId]);
      await insertMeeting(db, {
        eventId,
        startsAt: "2027-01-11T02:00:00Z",
        endsAt: "2027-01-11T02:30:00Z",
        hosts: [host],
      });
      const before = (await emailsSent(db)).length;

      await deleteEventAndMeetings(db, {
        eventId,
        replyTo: alice.email,
        now: slot("02:00"),
      });

      expect(await emailsAfter(before)).toEqual([]);
    });
  });
});
