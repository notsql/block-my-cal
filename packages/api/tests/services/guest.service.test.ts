import type { Database } from "@bmc/db";
import type { NewEvent } from "@bmc/db/schema/event";
import type { EventMember } from "@bmc/db/schema/event-member";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { EmailSender } from "../../src/emails/email";
import { runEmailJobs } from "../../src/services/email-job.service";
import {
  findGuestIdentityByToken,
  inviteGuest,
  listGuests,
  removeGuest,
  rotateGuestTokens,
} from "../../src/services/guest.service";
import { sendMeetings } from "../../src/services/meeting-status.service";
import type { TestUser } from "../helpers/db";
import { createTestDb, insertEvent, insertGuest, WEB_URL } from "../helpers/db";
import {
  emailRecipients,
  emailsSent,
  interviewsAt,
  lastEmailedGuest,
  meetingsOf,
  NOW,
  setUpBookableEvent,
  slot,
  span,
  submitAs,
} from "../helpers/guest";

describe("guest service", () => {
  let db: Database;
  let alice: TestUser;
  let eventId: string;
  let host: EventMember;
  let slug: string;
  let techId: string;

  const setUp = async (values: Partial<NewEvent> = {}) => {
    ({ alice, eventId, slug, techId, host } = await setUpBookableEvent(
      db,
      values
    ));
  };

  const submit = async (email: string, starts: Date[], teamIds = [techId]) =>
    await submitAs(db, {
      slug,
      email,
      teamIds,
      times: interviewsAt(...starts),
    });

  const guestByToken = async () => await lastEmailedGuest(db);

  const liveMeetings = async () => await meetingsOf(db, eventId);

  beforeEach(async () => {
    db = await createTestDb();
  });

  describe("inviteGuest", () => {
    it("invites a guest to an invite-only event and emails their link", async () => {
      await setUp({ access: "invite_only" });

      const invited = await inviteGuest(db, {
        eventId,
        name: "Gina",
        email: "gina@example.com",
        inviter: { memberId: host.id, name: alice.name },
        webUrl: WEB_URL,
      });

      expect(invited).toMatchObject({
        eventId,
        name: "Gina",
        email: "gina@example.com",
        createdAt: expect.any(Date) as Date,
        status: "invited",
        teamIds: [],
        times: [],
      });
      expect((await guestByToken()).id).toBe(invited.id);
      expect(await emailsSent(db)).toMatchObject([
        { to: "gina@example.com", replyTo: alice.email },
      ]);
      expect(await emailRecipients(db)).toEqual([
        { guestId: invited.id, replyToId: host.id },
      ]);
    });

    it("invites a guest to an open event too", async () => {
      await setUp();

      const invited = await inviteGuest(db, {
        eventId,
        name: "Gina",
        email: "gina@example.com",
        inviter: { memberId: host.id, name: alice.name },
        webUrl: WEB_URL,
      });

      expect(invited.status).toBe("invited");
      expect((await guestByToken()).id).toBe(invited.id);
    });

    it("refuses an email already invited", async () => {
      await setUp({ access: "invite_only" });
      const invite = {
        eventId,
        name: "Gina",
        email: "gina@example.com",
        inviter: { memberId: host.id, name: alice.name },
        webUrl: WEB_URL,
      };
      await inviteGuest(db, invite);

      await expect(inviteGuest(db, invite)).rejects.toMatchObject({
        code: "CONFLICT",
      });
    });
  });

  describe("listGuests and removeGuest", () => {
    beforeEach(async () => {
      await setUp();
    });

    it("lists the event's guests with their choices", async () => {
      await submit("gina@example.com", [slot("01:00")]);
      const [drafted] = await liveMeetings();

      expect(await listGuests(db, eventId)).toEqual([
        {
          id: expect.any(String) as string,
          createdAt: expect.any(Date) as Date,
          eventId,
          name: "Gina",
          email: "gina@example.com",
          status: "drafted",
          submittedAt: NOW,
          teamIds: [techId],
          times: [span("01:00", "01:30")],
          meetingId: drafted?.id,
        },
      ]);
    });

    it("removes a guest and the draft meeting they leave empty", async () => {
      await submit("gina@example.com", [slot("01:00")]);
      const guest = await guestByToken();

      await removeGuest(db, {
        eventId,
        guestId: guest.id,
        replyTo: { email: alice.email, id: host.id },
      });

      expect(await listGuests(db, eventId)).toEqual([]);
      expect(await liveMeetings()).toEqual([]);
    });

    it("removes a guest whose meeting was sent, cancelling it and telling them and the panel", async () => {
      await submit("gina@example.com", [slot("01:00")]);
      const guest = await guestByToken();
      const [drafted] = await liveMeetings();
      await sendMeetings(db, {
        eventId,
        meetingIds: [drafted?.id ?? ""],
        sender: { userId: alice.id, memberId: host.id },
        now: NOW,
        webUrl: WEB_URL,
      });
      const before = (await emailsSent(db)).length;

      await removeGuest(db, {
        eventId,
        guestId: guest.id,
        replyTo: { email: alice.email, id: host.id },
      });

      expect(await listGuests(db, eventId)).toEqual([]);
      expect((await liveMeetings())[0]?.status).toBe("cancelled");
      expect((await emailsSent(db)).slice(before).map(({ to }) => to)).toEqual([
        alice.email,
        "gina@example.com",
      ]);
      expect((await emailRecipients(db)).slice(before)).toEqual([
        { memberId: host.id, replyToId: host.id },
        { to: "gina@example.com", replyTo: alice.email },
      ]);
    });

    it("delivers the removed guest only their cancellation, not what was still waiting", async () => {
      await submit("gina@example.com", [slot("01:00")]);
      const guest = await guestByToken();
      const [drafted] = await liveMeetings();
      await sendMeetings(db, {
        eventId,
        meetingIds: [drafted?.id ?? ""],
        sender: { userId: alice.id, memberId: host.id },
        now: NOW,
        webUrl: WEB_URL,
      });
      await removeGuest(db, {
        eventId,
        guestId: guest.id,
        replyTo: { email: alice.email, id: host.id },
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
      ).toEqual([
        {
          to: alice.email,
          replyTo: alice.email,
          subject: "You have been scheduled for Committee interviews",
        },
        {
          to: alice.email,
          replyTo: alice.email,
          subject: "Meeting cancelled for Committee interviews",
        },
        {
          to: "gina@example.com",
          replyTo: alice.email,
          subject: "Meeting cancelled for Committee interviews",
        },
      ]);
      expect(await db.query.job.findMany()).toEqual([]);
    });

    it("cannot reach a guest of another event", async () => {
      const otherEvent = await insertEvent(db);
      const stranger = await insertGuest(db, { eventId: otherEvent.id });

      await expect(
        removeGuest(db, {
          eventId,
          guestId: stranger.id,
          replyTo: { email: alice.email, id: host.id },
        })
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });

  describe("rotateGuestTokens", () => {
    it("gives each guest its own new working token", async () => {
      eventId = (await insertEvent(db)).id;
      const gina = await insertGuest(db, { eventId });
      const hal = await insertGuest(db, {
        eventId,
        name: "Hal",
        email: "hal@example.com",
      });

      const tokens = await rotateGuestTokens(db, [gina.id, hal.id]);

      expect(
        (await findGuestIdentityByToken(db, tokens.get(gina.id) ?? ""))?.id
      ).toBe(gina.id);
      expect(
        (await findGuestIdentityByToken(db, tokens.get(hal.id) ?? ""))?.id
      ).toBe(hal.id);
    });
  });
});
