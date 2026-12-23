import type { Database } from "@bmc/db";
import { availabilityBlock } from "@bmc/db/schema/availability-block";
import { event } from "@bmc/db/schema/event";
import type { EventMember } from "@bmc/db/schema/event-member";
import type { Guest } from "@bmc/db/schema/guest";
import { meeting } from "@bmc/db/schema/meeting";
import { meetingGuest } from "@bmc/db/schema/meeting-guest";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import {
  findGuest,
  replaceGuestChoices,
} from "../../src/services/guest.service";
import {
  clearHost,
  listAvailableStarts,
  listMeetingOptions,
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
  insertGuest,
  insertMeeting,
  insertMember,
  insertRoom,
  WEB_URL,
} from "../helpers/db";
import {
  DAY,
  emailRecipients,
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
      sender: { userId: alice.id, memberId: aliceHost.id },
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
      replyToId: aliceHost.id,
    });

  const clear = async (memberId = aliceHost.id) =>
    await clearHost(db, {
      eventId,
      meetingId,
      memberId,
      replyToId: aliceHost.id,
    });

  const fill = async (toMemberId = bobHost.id) =>
    await swapHost(db, {
      eventId,
      meetingId,
      toMemberId,
      replyToId: aliceHost.id,
    });

  const move = async (startsAt: Date, roomId: string | null = null) =>
    await moveMeeting(db, {
      eventId,
      meetingId,
      startsAt,
      roomId,
      replyToId: aliceHost.id,
      webUrl: WEB_URL,
    });

  const emailsAfter = async (count: number) =>
    (await emailsSent(db)).slice(count);

  const recipientsAfter = async (count: number) =>
    (await emailRecipients(db)).slice(count);

  // Gina, then these members, by ID and with replies to Alice.
  const ginaAnd = (...members: EventMember[]) => [
    { guestId: guest.id, replyToId: aliceHost.id },
    ...members.map(({ id }) => ({ memberId: id, replyToId: aliceHost.id })),
  ];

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
        { memberId: bobHost.id, email: bob.email, name: "bob" },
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
      expect(await recipientsAfter(before)).toEqual(
        ginaAnd(bobHost, aliceHost)
      );
    });

    it("fills an empty seat, clearing the flag once every team is covered", async () => {
      await clear();

      const edited = await fill();

      expect(edited.meeting.hosts.map(({ memberId }) => memberId)).toEqual([
        bobHost.id,
      ]);
      expect(edited.meeting.needsAttention).toBe(false);
    });

    it("counts a host from another team as filling the empty seat", async () => {
      const carol = await createUser(db, "carol");
      const carolHost = await insertMember(db, {
        eventId,
        user: carol,
        role: "host",
        status: "active",
      });
      await insertBlock(db, {
        eventId,
        memberId: carolHost.id,
        startsAt: `${DAY}T01:00:00Z`,
        endsAt: `${DAY}T03:00:00Z`,
      });
      await clear();

      const edited = await fill(carolHost.id);

      expect(edited.meeting.needsAttention).toBe(false);
    });

    it("keeps the flag while a team is still short", async () => {
      await db
        .update(event)
        .set({ hostsPerTeam: 2 })
        .where(eq(event.id, eventId));

      expect((await swap()).meeting.needsAttention).toBe(true);
    });

    it("refuses a host who is not on the meeting", async () => {
      await expect(
        swapHost(db, {
          eventId,
          meetingId,
          fromMemberId: bobHost.id,
          toMemberId: aliceHost.id,
          replyToId: aliceHost.id,
        })
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });

  describe("clearHost", () => {
    it("takes the host off and flags the meeting when a team is left short", async () => {
      const edited = await clear();

      expect(edited.meeting.hosts).toEqual([]);
      expect(edited.meeting.needsAttention).toBe(true);
      await expect(send()).rejects.toMatchObject({ code: "CONFLICT" });
    });

    it("leaves the meeting unflagged when every team is still covered", async () => {
      await fill();

      const edited = await clear();

      expect(edited.meeting.hosts.map(({ memberId }) => memberId)).toEqual([
        bobHost.id,
      ]);
      expect(edited.meeting.needsAttention).toBe(false);
    });

    it("keeps a flag the meeting already had", async () => {
      await fill();
      await db.update(meeting).set({ needsAttention: true });

      expect((await clear()).meeting.needsAttention).toBe(true);
    });

    it("tells the guest and the removed host when the meeting was sent", async () => {
      await fill();
      await send();
      const before = (await emailsSent(db)).length;

      await clear();

      expect(
        (await emailsAfter(before)).map(({ to, subject }) => ({ to, subject }))
      ).toEqual(
        ["gina@example.com", alice.email].map((to) => ({
          to,
          subject: "Meeting changed for Committee interviews",
        }))
      );
      expect(await recipientsAfter(before)).toEqual(ginaAnd(aliceHost));
    });

    it("refuses a host who is not on the meeting", async () => {
      await expect(clear(bobHost.id)).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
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

    it("refuses a time when every host is already booked", async () => {
      await insertMeeting(db, {
        eventId,
        startsAt: `${DAY}T02:00:00Z`,
        endsAt: `${DAY}T02:30:00Z`,
        hosts: [aliceHost, bobHost],
      });

      await expect(move(slot("02:00"))).rejects.toMatchObject({
        code: "CONFLICT",
      });
    });

    it("swaps a host booked at the new time for one who is free", async () => {
      await insertMeeting(db, {
        eventId,
        startsAt: `${DAY}T02:00:00Z`,
        endsAt: `${DAY}T02:30:00Z`,
        hosts: [aliceHost],
      });

      const edited = await move(slot("02:00"));

      expect(edited).toMatchObject({
        warnings: [],
        meeting: { hosts: [{ memberId: bobHost.id }] },
      });
      expect(
        await db.query.meetingHost.findMany({
          where: { meetingId },
          columns: { memberId: true, startsAt: true },
        })
      ).toEqual([{ memberId: bobHost.id, startsAt: slot("02:00") }]);
    });

    it("tells a host swapped in or out when the meeting was sent", async () => {
      await send();
      await insertMeeting(db, {
        eventId,
        startsAt: `${DAY}T02:00:00Z`,
        endsAt: `${DAY}T02:30:00Z`,
        hosts: [aliceHost],
      });
      const before = (await emailsSent(db)).length;

      await move(slot("02:00"));

      expect((await emailsAfter(before)).map(({ to }) => to)).toEqual([
        "gina@example.com",
        bob.email,
        alice.email,
      ]);
      expect(await recipientsAfter(before)).toEqual(
        ginaAnd(bobHost, aliceHost)
      );
    });

    it("swaps a room booked at the new time for one that is free", async () => {
      const [roomA, roomB] = await Promise.all([
        insertRoom(db, eventId, "Room A"),
        insertRoom(db, eventId, "Room B"),
      ]);

      await Promise.all([
        db.update(event).set({ format: "in_person" }),
        db.update(meeting).set({ format: "in_person", roomId: roomA.id }),
        ...[roomA, roomB].map(({ id }) =>
          insertBlock(db, {
            eventId,
            roomId: id,
            startsAt: `${DAY}T01:00:00Z`,
            endsAt: `${DAY}T03:00:00Z`,
          })
        ),
        insertMeeting(db, {
          eventId,
          format: "in_person",
          roomId: roomA.id,
          startsAt: `${DAY}T02:00:00Z`,
          endsAt: `${DAY}T02:30:00Z`,
        }),
      ]);

      const edited = await move(slot("02:00"), roomA.id);

      expect(edited).toMatchObject({
        warnings: [],
        meeting: { room: { id: roomB.id } },
      });
    });

    it("keeps the room asked for when the time stays", async () => {
      const [roomA, roomB] = await Promise.all([
        insertRoom(db, eventId, "Room A"),
        insertRoom(db, eventId, "Room B"),
      ]);

      await Promise.all([
        db.update(event).set({ format: "in_person" }),
        db.update(meeting).set({ format: "in_person", roomId: roomA.id }),
      ]);

      const edited = await move(slot("01:00"), roomB.id);

      expect(edited.meeting.room?.id).toBe(roomB.id);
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
      expect(await recipientsAfter(before)).toEqual(ginaAnd(aliceHost));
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

  describe("listMeetingOptions", () => {
    const optionsNow = async () =>
      await listMeetingOptions(db, { eventId, now: NOW });

    it("offers the times the guest chose, and who is free at the meeting's time", async () => {
      await replaceGuestChoices(db, guest.id, {
        slotStarts: [slot("01:00"), slot("02:00")],
        status: "drafted",
        submittedAt: NOW,
        teamIds:
          (await meetingsOf(db, eventId))[0]?.meetingTeams.map(
            ({ teamId }) => teamId
          ) ?? [],
      });

      expect(await optionsNow()).toEqual([
        {
          meetingId,
          startsAts: [slot("01:00"), slot("02:00")],
          hostIds: [aliceHost.id, bobHost.id].sort(),
          roomIds: [],
        },
      ]);
    });

    it("offers only the times every guest in a group meeting chose", async () => {
      const [teamId] =
        (await meetingsOf(db, eventId))[0]?.meetingTeams.map(
          ({ teamId: id }) => id
        ) ?? [];
      const other = await insertGuest(db, {
        eventId,
        email: "omar@example.com",
        status: "drafted",
      });

      await Promise.all([
        replaceGuestChoices(db, guest.id, {
          slotStarts: [slot("01:00"), slot("02:00")],
          status: "drafted",
          submittedAt: NOW,
          teamIds: [teamId ?? ""],
        }),
        replaceGuestChoices(db, other.id, {
          slotStarts: [slot("01:30"), slot("02:00")],
          status: "drafted",
          submittedAt: NOW,
          teamIds: [teamId ?? ""],
        }),
        db.insert(meetingGuest).values({ meetingId, guestId: other.id }),
      ]);

      expect((await optionsNow())[0]?.startsAts).toEqual([slot("02:00")]);
    });

    it("leaves out cancelled meetings", async () => {
      await db.update(meeting).set({ status: "cancelled" });

      expect(await optionsNow()).toEqual([]);
    });
  });

  describe("listAvailableStarts", () => {
    it("lists every time the meeting could be held", async () => {
      expect(
        await listAvailableStarts(db, { eventId, meetingId, now: NOW })
      ).toEqual(["01:00", "01:30", "02:00", "02:30"].map((time) => slot(time)));
    });

    it("refuses a meeting that is cancelled", async () => {
      await db.update(meeting).set({ status: "cancelled" });

      await expect(
        listAvailableStarts(db, { eventId, meetingId, now: NOW })
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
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
        replyToId: aliceHost.id,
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
          replyToId: aliceHost.id,
        })
      ).rejects.toMatchObject({ code: "CONFLICT" });
    });
  });
});
