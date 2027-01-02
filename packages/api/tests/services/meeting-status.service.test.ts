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
  createUser,
  insertEvent,
  insertMeeting,
  insertMember,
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

const LATER = new Date("2027-01-10T06:00:00Z");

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

  // Books a guest at this time, which drafts a meeting with Alice on the panel, or adds them
  // to the group meeting already there.
  const draftFor = async (
    email = "gina@example.com",
    time = "01:00"
  ): Promise<{ guest: Guest; meetingId: string }> => {
    await submitAs(db, {
      slug,
      email,
      teamIds: [techId],
      times: interviewsAt(slot(time)),
    });
    const guest = await lastEmailedGuest(db);
    const drafted = (await meetingsOf(db, eventId)).find(({ meetingGuests }) =>
      meetingGuests.some(({ guestId }) => guestId === guest.id)
    );

    if (!drafted) {
      throw new Error("No meeting was drafted");
    }

    return { guest, meetingId: drafted.id };
  };

  const send = async (meetingIds: string[], now = NOW) =>
    await sendMeetings(db, {
      eventId,
      meetingIds,
      sender: { userId: alice.id, memberId: host.id },
      now,
      webUrl: WEB_URL,
    });

  // A group meeting sent to one guest, who accepted it, before a second guest booked into it.
  const sentWithLateJoiner = async () => {
    await db.update(event).set({ groupCap: 2 });
    const first = await draftFor("first@example.com");
    await send([first.meetingId]);
    const firstToken = await lastEmailedToken(db);
    await acceptMeeting(db, { guestId: first.guest.id, now: NOW });
    const late = await draftFor("late@example.com");
    const lateToken = await lastEmailedToken(db);

    expect(late.meetingId).toBe(first.meetingId);
    expect(late.guest.status).toBe("drafted");

    return {
      first: first.guest,
      firstToken,
      late: late.guest,
      lateToken,
      meetingId: first.meetingId,
    };
  };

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

    it("sends a sent meeting only to the guest who joined it late", async () => {
      const { first, firstToken, late, lateToken, meetingId } =
        await sentWithLateJoiner();
      const bob = await createUser(db, "bob");
      const sender = await insertMember(db, {
        eventId,
        user: bob,
        role: "organiser",
        status: "active",
      });
      const before = (await emailsSent(db)).length;

      const [sent] = await sendMeetings(db, {
        eventId,
        meetingIds: [meetingId],
        sender: { userId: bob.id, memberId: sender.id },
        now: LATER,
        webUrl: WEB_URL,
      });

      const emails = await emailsAfter(before);
      const newToken = emails[0]?.text.match(TOKEN_IN_LINK)?.groups?.token;
      expect(emails.map(({ to, subject }) => ({ to, subject }))).toEqual([
        {
          to: "late@example.com",
          subject: "Your meeting for Committee interviews",
        },
      ]);
      expect(await recipientsAfter(before)).toEqual([
        { guestId: late.id, replyToId: sender.id },
      ]);
      expect((await findGuestIdentityByToken(db, newToken ?? ""))?.id).toBe(
        late.id
      );
      expect(await findGuestIdentityByToken(db, lateToken)).toBeUndefined();
      expect((await findGuestIdentityByToken(db, firstToken))?.id).toBe(
        first.id
      );
      expect(await statusOf(late.id)).toBe("sent");
      expect(await statusOf(first.id)).toBe("accepted");
      expect(sent).toMatchObject({
        id: meetingId,
        status: "sent",
        sentAt: NOW,
      });
      expect(
        sent?.guests.map(({ id, acceptedAt }) => ({ id, acceptedAt }))
      ).toEqual([
        { id: first.id, acceptedAt: NOW },
        { id: late.id, acceptedAt: null },
      ]);
      expect((await meetingsOf(db, eventId))[0]).toMatchObject({
        status: "sent",
        sentAt: NOW,
        sentBy: alice.id,
      });
    });

    it("sends drafts and late joiners' meetings together, each by its own rule", async () => {
      const { first, late, meetingId } = await sentWithLateJoiner();
      const draft = await draftFor("new@example.com", "02:00");
      const before = (await emailsSent(db)).length;

      const sent = await send([draft.meetingId, meetingId], LATER);

      expect(
        new Map(sent.map(({ id, status, sentAt }) => [id, { status, sentAt }]))
      ).toEqual(
        new Map([
          [meetingId, { status: "sent", sentAt: NOW }],
          [draft.meetingId, { status: "sent", sentAt: LATER }],
        ])
      );
      expect(
        (await emailsAfter(before)).map(({ to }) => to).toSorted()
      ).toEqual([alice.email, "late@example.com", "new@example.com"]);
      expect(await statusOf(first.id)).toBe("accepted");
      expect(await statusOf(late.id)).toBe("sent");
      expect(await statusOf(draft.guest.id)).toBe("sent");
    });

    it("sends nothing in a call with a cancelled meeting or one whose guests all have their invite", async () => {
      const { meetingId } = await sentWithLateJoiner();
      await send([meetingId]);
      const draft = await draftFor("new@example.com", "02:00");
      const before = (await emailsSent(db)).length;

      await expect(send([draft.meetingId, meetingId])).rejects.toMatchObject({
        code: "CONFLICT",
      });
      expect(await emailsAfter(before)).toEqual([]);

      await cancelMeeting(db, { eventId, meetingId, replyToId: host.id });
      const afterCancelling = (await emailsSent(db)).length;

      await expect(send([draft.meetingId, meetingId])).rejects.toMatchObject({
        code: "CONFLICT",
      });
      expect(await emailsAfter(afterCancelling)).toEqual([]);
      expect(await statusOf(draft.guest.id)).toBe("drafted");
    });

    it("refuses a late joiner's meeting that needs attention", async () => {
      const { late, meetingId } = await sentWithLateJoiner();
      await db.update(meeting).set({ needsAttention: true });

      await expect(send([meetingId])).rejects.toMatchObject({
        code: "CONFLICT",
        message: expect.stringContaining(
          "Fix the meetings that need attention before sending them"
        ),
      });
      expect(await statusOf(late.id)).toBe("drafted");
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
