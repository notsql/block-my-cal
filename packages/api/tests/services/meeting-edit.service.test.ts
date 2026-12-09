import type { Database } from "@bmc/db";
import { availabilityBlock } from "@bmc/db/schema/availability-block";
import type { EventMember } from "@bmc/db/schema/event-member";
import type { Guest } from "@bmc/db/schema/guest";
import { meeting } from "@bmc/db/schema/meeting";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { findGuest } from "../../src/services/guest.service";
import {
  moveMeeting,
  reassignMeeting,
  swapHost,
} from "../../src/services/meeting-edit.service";
import {
  acceptMeeting,
  sendMeetings,
} from "../../src/services/meeting-status.service";
import type { TestUser } from "../helpers/db";
import {
  addToTeams,
  createTestDb,
  createUser,
  insertBlock,
  insertEvent,
  insertMeeting,
  insertMember,
  insertRoom,
  WEB_URL,
} from "../helpers/db";
import {
  DAY,
  emailsSent,
  lastEmailedGuest,
  meetingsOf,
  NOW,
  setUpBookableEvent,
  slot,
  submitAs,
} from "../helpers/guest";

describe("meeting edit service", () => {
  let db: Database;
  let alice: TestUser;
  let bob: TestUser;
  let aliceHost: EventMember;
  let bobHost: EventMember;
  let eventId: string;
  let guest: Guest;
  let meetingId: string;

  const addBob = async (from = "01:00") => {
    bob = await createUser(db, "bob");
    bobHost = await insertMember(db, {
      eventId,
      user: bob,
      role: "host",
      status: "active",
    });
    await insertBlock(db, {
      eventId,
      memberId: bobHost.id,
      startsAt: `${DAY}T${from}:00Z`,
      endsAt: `${DAY}T03:00:00Z`,
    });
  };

  const send = async () => {
    await sendMeetings(db, {
      eventId,
      meetingIds: [meetingId],
      sender: { userId: alice.id, email: alice.email },
      now: NOW,
      webUrl: WEB_URL,
    });
  };

  const swap = async () =>
    await swapHost(db, {
      eventId,
      meetingId,
      fromMemberId: aliceHost.id,
      toMemberId: bobHost.id,
      replyTo: alice.email,
    });

  const move = async (startsAt: Date, roomId: string | null = null) =>
    await moveMeeting(db, {
      eventId,
      meetingId,
      startsAt,
      roomId,
      replyTo: alice.email,
      webUrl: WEB_URL,
    });

  const emailsAfter = async (count: number) =>
    (await emailsSent(db)).slice(count);

  beforeEach(async () => {
    db = await createTestDb();
    let slug: string;
    let techId: string;
    ({
      alice,
      eventId,
      slug,
      techId,
      host: aliceHost,
    } = await setUpBookableEvent(db));
    await addBob();
    await addToTeams(db, bobHost.id, [techId]);
    await submitAs(db, {
      slug,
      email: "gina@example.com",
      teamIds: [techId],
      slotStarts: [slot("01:00")],
    });
    guest = await lastEmailedGuest(db);
    meetingId = (await meetingsOf(db, eventId))[0]?.id ?? "";
  });

  describe("swapHost", () => {
    it("puts the new host on the panel in place of the old", async () => {
      const edited = await swap();

      expect(edited.warnings).toEqual([]);
      expect(edited.meeting.hosts).toEqual([
        { memberId: bobHost.id, email: bob.email },
      ]);
    });

    it("allows a host outside their availability, with a warning", async () => {
      await db
        .delete(availabilityBlock)
        .where(eq(availabilityBlock.memberId, bobHost.id));

      const edited = await swap();

      expect(edited.meeting.hosts.map(({ memberId }) => memberId)).toEqual([
        bobHost.id,
      ]);
      expect(edited.warnings).toEqual([
        { kind: "host_unavailable", memberId: bobHost.id },
      ]);
    });

    it("clears the meeting's need for attention", async () => {
      await db.update(meeting).set({ needsAttention: true });

      expect((await swap()).meeting.needsAttention).toBe(false);
    });

    it("refuses a host already in another meeting at that time", async () => {
      await insertMeeting(db, {
        eventId,
        startsAt: `${DAY}T01:00:00Z`,
        endsAt: `${DAY}T01:30:00Z`,
        hosts: [bobHost],
      });

      await expect(swap()).rejects.toMatchObject({ code: "CONFLICT" });
    });

    it("tells the guest and both hosts when the meeting was sent", async () => {
      await send();
      const before = (await emailsSent(db)).length;

      await swap();

      expect(
        (await emailsAfter(before)).map(({ to, subject }) => ({ to, subject }))
      ).toEqual(
        ["gina@example.com", bob.email, alice.email].map((to) => ({
          to,
          subject: "Meeting changed for Committee interviews",
        }))
      );
    });

    it("refuses a host who is not on the meeting", async () => {
      await expect(
        swapHost(db, {
          eventId,
          meetingId,
          fromMemberId: bobHost.id,
          toMemberId: aliceHost.id,
          replyTo: alice.email,
        })
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });

  describe("moveMeeting", () => {
    it("moves the meeting and its hosts' busy time", async () => {
      const edited = await move(slot("02:00"));

      expect(edited).toMatchObject({
        warnings: [],
        meeting: { startsAt: slot("02:00"), endsAt: slot("02:30") },
      });
      expect(
        await db.query.meetingHost.findMany({
          columns: { startsAt: true, endsAt: true },
        })
      ).toEqual([{ startsAt: slot("02:00"), endsAt: slot("02:30") }]);
    });

    it("allows a time outside the hosts' availability and the event's dates, with warnings", async () => {
      const edited = await move(slot("02:00", "2027-01-20"));

      expect(edited.warnings).toEqual([
        { kind: "host_unavailable", memberId: aliceHost.id },
        { kind: "outside_event_dates" },
      ]);
    });

    it("refuses a time when a host is already booked", async () => {
      await insertMeeting(db, {
        eventId,
        startsAt: `${DAY}T02:00:00Z`,
        endsAt: `${DAY}T02:30:00Z`,
        hosts: [aliceHost],
      });

      await expect(move(slot("02:00"))).rejects.toMatchObject({
        code: "CONFLICT",
      });
    });

    it("asks a guest who accepted to accept the new time, telling them and the panel", async () => {
      await send();
      await acceptMeeting(db, { guestId: guest.id, now: NOW });
      const before = (await emailsSent(db)).length;

      const edited = await move(slot("02:00"));

      expect(edited.meeting.guests[0]?.acceptedAt).toBeNull();
      expect((await findGuest(db, guest.id))?.status).toBe("sent");
      expect((await emailsAfter(before)).map(({ to }) => to)).toEqual([
        "gina@example.com",
        alice.email,
      ]);
    });

    it("refuses a room of another event", async () => {
      const other = await insertEvent(db);
      const stranger = await insertRoom(db, other.id, "Elsewhere");

      await expect(move(slot("01:00"), stranger.id)).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
    });

    it("refuses a room for an online meeting", async () => {
      const roomA = await insertRoom(db, eventId, "Room A");

      await expect(move(slot("01:00"), roomA.id)).rejects.toMatchObject({
        code: "BAD_REQUEST",
      });
    });
  });

  describe("reassignMeeting", () => {
    it("forms a new panel when a host can no longer make it", async () => {
      await db
        .delete(availabilityBlock)
        .where(eq(availabilityBlock.memberId, aliceHost.id));
      await db.update(meeting).set({ needsAttention: true });

      const edited = await reassignMeeting(db, {
        eventId,
        meetingId,
        replyTo: alice.email,
      });

      expect(edited.meeting).toMatchObject({
        needsAttention: false,
        hosts: [{ memberId: bobHost.id }],
      });
    });

    it("refuses when no panel fits the meeting's time", async () => {
      await db.delete(availabilityBlock);

      await expect(
        reassignMeeting(db, {
          eventId,
          meetingId,
          replyTo: alice.email,
        })
      ).rejects.toMatchObject({ code: "CONFLICT" });
    });
  });
});
