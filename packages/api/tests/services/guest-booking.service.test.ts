import type { Database } from "@bmc/db";
import type { NewEvent } from "@bmc/db/schema/event";
import { event } from "@bmc/db/schema/event";
import type { EventMember } from "@bmc/db/schema/event-member";
import { beforeEach, describe, expect, it } from "vitest";
import { inviteGuest } from "../../src/services/guest.service";
import {
  cancelBooking,
  changeChoices,
  getBooking,
  submitBooking,
} from "../../src/services/guest-booking.service";
import { sendMeetings } from "../../src/services/meeting-status.service";
import type { TestUser } from "../helpers/db";
import {
  createTestDb,
  insertEvent,
  insertGuest,
  insertMeeting,
  insertTeam,
  WEB_URL,
} from "../helpers/db";
import {
  emailsSent,
  lastEmailedGuest,
  lastEmailedToken,
  meetingsOf,
  NOW,
  setUpBookableEvent,
  slot,
  submitAs,
} from "../helpers/guest";

describe("guest booking service", () => {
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

  const submit = async (
    email: string,
    slotStarts: Date[],
    teamIds = [techId]
  ) => await submitAs(db, { slug, email, slotStarts, teamIds });

  const emails = async () => await emailsSent(db);

  const lastToken = async () => await lastEmailedToken(db);

  const guestByToken = async () => await lastEmailedGuest(db);

  const liveMeetings = async () => await meetingsOf(db, eventId);

  beforeEach(async () => {
    db = await createTestDb();
  });

  describe("submitBooking in immediate mode", () => {
    beforeEach(async () => {
      await setUp();
    });

    it("drafts a meeting for the guest and emails them their link", async () => {
      const booking = await submit("gina@example.com", [slot("02:00")]);

      const [drafted] = await liveMeetings();
      const guest = await guestByToken();

      expect(booking).toMatchObject({
        name: "Gina",
        email: "gina@example.com",
        status: "drafted",
        teamIds: [techId],
        slotStarts: [slot("02:00")],
        meeting: null,
      });
      expect(drafted).toMatchObject({
        status: "draft",
        startsAt: slot("02:00"),
        endsAt: slot("02:30"),
        teamSetKey: techId,
        meetingHosts: [{ memberId: host.id }],
        meetingTeams: [{ teamId: techId }],
        meetingGuests: [{ guestId: guest.id }],
      });
      expect(guest.submittedAt).toEqual(NOW);
      expect((await emails()).at(-1)).toMatchObject({
        to: "gina@example.com",
        replyTo: alice.email,
      });
    });

    it("refuses when someone else has taken every time chosen", async () => {
      await submit("first@example.com", [slot("02:00")]);

      await expect(
        submit("second@example.com", [slot("02:00")])
      ).rejects.toMatchObject({ code: "CONFLICT" });
      expect(
        await db.query.guest.findFirst({
          where: { email: "second@example.com" },
        })
      ).toBeUndefined();
    });

    it("puts a second guest in the same group meeting", async () => {
      await db.update(event).set({ groupCap: 2 });

      await submit("first@example.com", [slot("02:00")]);
      await submit("second@example.com", [slot("02:00")]);

      const meetings = await liveMeetings();

      expect(meetings).toHaveLength(1);
      expect(meetings[0]?.meetingGuests).toHaveLength(2);
    });

    it("ignores chosen times that have started", async () => {
      await expect(
        submitBooking(db, {
          slug,
          name: "Gina",
          email: "gina@example.com",
          teamIds: [techId],
          slotStarts: [slot("01:00")],
          now: slot("01:15"),
          webUrl: WEB_URL,
        })
      ).rejects.toMatchObject({ code: "CONFLICT" });
    });

    it("refuses an email that has already booked", async () => {
      await submit("gina@example.com", [slot("01:00")]);

      await expect(
        submit("gina@example.com", [slot("02:00")])
      ).rejects.toMatchObject({ code: "CONFLICT" });
    });

    it("refuses a team the guest cannot choose", async () => {
      const otherEvent = await insertEvent(db);
      const other = await insertTeam(db, otherEvent.id, "Other");

      await expect(
        submit("gina@example.com", [slot("02:00")], [other.id])
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });

  describe("submitBooking", () => {
    it("refuses an event that is by invitation only", async () => {
      await setUp({ access: "invite_only" });

      await expect(
        submit("gina@example.com", [slot("02:00")])
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });

    it("refuses a closed event", async () => {
      await setUp({ status: "closed" });

      await expect(
        submit("gina@example.com", [slot("02:00")])
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });
  });

  describe("submitBooking in bulk mode", () => {
    beforeEach(async () => {
      await setUp({
        mode: "bulk",
        bulkDeadline: new Date("2027-01-10T12:00:00Z"),
      });
    });

    it("stores the choices without drafting a meeting", async () => {
      const booking = await submit("gina@example.com", [
        slot("02:00"),
        slot("01:00"),
      ]);

      expect(booking).toMatchObject({
        status: "submitted",
        slotStarts: [slot("01:00"), slot("02:00")],
      });
      expect(await liveMeetings()).toEqual([]);
    });

    it("refuses a time no panel could take", async () => {
      await expect(
        submit("gina@example.com", [slot("05:00")])
      ).rejects.toMatchObject({ code: "CONFLICT" });
    });

    it("refuses choices after the deadline", async () => {
      await expect(
        submitBooking(db, {
          slug,
          name: "Gina",
          email: "gina@example.com",
          teamIds: [techId],
          slotStarts: [slot("02:00")],
          now: new Date("2027-01-10T13:00:00Z"),
          webUrl: WEB_URL,
        })
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });
  });

  describe("changeChoices", () => {
    it("moves a drafted guest, deleting the meeting they leave", async () => {
      await setUp();
      await submit("gina@example.com", [slot("01:00")]);
      const guest = await guestByToken();

      const booking = await changeChoices(db, {
        guestId: guest.id,
        token: await lastToken(),
        teamIds: [techId],
        slotStarts: [slot("02:30")],
        now: NOW,
        webUrl: WEB_URL,
      });

      const meetings = await liveMeetings();

      expect(booking).toMatchObject({
        status: "drafted",
        slotStarts: [slot("02:30")],
      });
      expect(meetings.map(({ startsAt }) => startsAt)).toEqual([slot("02:30")]);
      expect(await emails()).toHaveLength(2);
    });

    it("lets an invited guest make their first choices", async () => {
      await setUp({ access: "invite_only" });
      const invited = await inviteGuest(db, {
        eventId,
        name: "Gina",
        email: "gina@example.com",
        inviter: alice,
        webUrl: WEB_URL,
      });

      const booking = await changeChoices(db, {
        guestId: invited.id,
        token: await lastToken(),
        teamIds: [techId],
        slotStarts: [slot("01:00")],
        now: NOW,
        webUrl: WEB_URL,
      });

      expect(booking.status).toBe("drafted");
    });

    it("refuses a guest whose meeting has been sent", async () => {
      await setUp();
      const sent = await insertGuest(db, { eventId, status: "sent" });

      await expect(
        changeChoices(db, {
          guestId: sent.id,
          token: "unused",
          teamIds: [techId],
          slotStarts: [slot("01:00")],
          now: NOW,
          webUrl: WEB_URL,
        })
      ).rejects.toMatchObject({ code: "CONFLICT" });
    });
  });

  describe("cancelBooking", () => {
    it("cancels a drafted guest and deletes their meeting", async () => {
      await setUp();
      await submit("gina@example.com", [slot("01:00")]);
      const guest = await guestByToken();

      const booking = await cancelBooking(db, guest.id);

      expect(booking.status).toBe("cancelled");
      expect(await liveMeetings()).toEqual([]);
    });

    it("keeps a group meeting other guests are still in", async () => {
      await setUp({ groupCap: 2 });
      await submit("first@example.com", [slot("01:00")]);
      const first = await guestByToken();
      await submit("second@example.com", [slot("01:00")]);

      await cancelBooking(db, first.id);

      const [kept] = await liveMeetings();

      expect(kept?.meetingGuests).toHaveLength(1);
    });

    it("lets a guest whose meeting was sent cancel, telling them and the panel", async () => {
      await setUp();
      await submit("gina@example.com", [slot("01:00")]);
      const guest = await guestByToken();
      const [drafted] = await liveMeetings();
      await sendMeetings(db, {
        eventId,
        meetingIds: [drafted?.id ?? ""],
        sender: { userId: alice.id, email: alice.email },
        now: NOW,
        webUrl: WEB_URL,
      });
      const before = (await emails()).length;

      const booking = await cancelBooking(db, guest.id);

      expect(booking.status).toBe("cancelled");
      expect((await liveMeetings())[0]?.status).toBe("cancelled");
      expect((await emails()).slice(before).map(({ to }) => to)).toEqual([
        alice.email,
        "gina@example.com",
      ]);
    });
  });

  describe("getBooking", () => {
    it("shows the meeting once it has been sent", async () => {
      await setUp();
      const guest = await insertGuest(db, { eventId, status: "sent" });
      await insertMeeting(db, {
        eventId,
        startsAt: "2027-01-11T01:00:00Z",
        endsAt: "2027-01-11T01:30:00Z",
        status: "sent",
        hosts: [host],
        guestIds: [guest.id],
      });

      expect((await getBooking(db, guest.id)).meeting).toEqual({
        startsAt: slot("01:00"),
        endsAt: slot("01:30"),
        format: "online",
        roomName: null,
      });
    });
  });
});
