import type { Database } from "@bmc/db";
import { event } from "@bmc/db/schema/event";
import type { EventMember } from "@bmc/db/schema/event-member";
import type { Guest } from "@bmc/db/schema/guest";
import type { Meeting } from "@bmc/db/schema/meeting";
import { meeting } from "@bmc/db/schema/meeting";
import { beforeEach, describe, expect, it } from "vitest";

import {
  removeMemberWithRepairs,
  setBlocksWithRepairs,
  setMemberTeamsWithRepairs,
  updateEventWithRepairs,
} from "../../src/services/meeting-repair.service";
import type { TestUser } from "../helpers/db";
import {
  addToTeams,
  createTestDb,
  createUser,
  eventSettings,
  insertBlock,
  insertGuest,
  insertMeeting,
  insertMember,
  insertRoom,
  insertTeam,
} from "../helpers/db";
import {
  DAY,
  emailsSent,
  meetingsOf,
  NOW,
  setUpBookableEvent,
  slot,
} from "../helpers/guest";

describe("meeting repair service", () => {
  let db: Database;
  let alice: TestUser;
  let bob: TestUser;
  let bobHost: EventMember;
  let carolHost: EventMember;
  let eventId: string;
  let techId: string;
  let gina: Guest;
  let booked: Meeting;

  const addHost = async (name: string, from = "01:00", to = "03:00") => {
    const person = await createUser(db, name);
    const host = await insertMember(db, {
      eventId,
      user: person,
      role: "host",
      status: "active",
    });
    await addToTeams(db, host.id, [techId]);
    await insertBlock(db, {
      eventId,
      memberId: host.id,
      startsAt: `${DAY}T${from}:00Z`,
      endsAt: `${DAY}T${to}:00Z`,
    });

    return { person, host };
  };

  const autoReassign = async () => {
    await db.update(event).set({ autoReassign: true });
  };

  const current = async (meetingId = booked.id) =>
    (await meetingsOf(db, eventId)).find(({ id }) => id === meetingId);

  const hostsOf = async (meetingId = booked.id) =>
    (await current(meetingId))?.meetingHosts.map(({ memberId }) => memberId);

  const repairing = { replyTo: "alice@example.com", now: NOW };

  const withdrawBob = async () =>
    await setBlocksWithRepairs(db, {
      eventId,
      owner: { memberId: bobHost.id },
      blocks: [],
      ...repairing,
    });

  beforeEach(async () => {
    db = await createTestDb();
    ({ alice, eventId, techId } = await setUpBookableEvent(db));
    ({ person: bob, host: bobHost } = await addHost("bob"));
    ({ host: carolHost } = await addHost("carol"));
    gina = await insertGuest(db, { eventId, status: "drafted" });
    booked = await insertMeeting(db, {
      eventId,
      startsAt: `${DAY}T01:00:00Z`,
      endsAt: `${DAY}T01:30:00Z`,
      teamIds: [techId],
      hosts: [bobHost],
      guestIds: [gina.id],
    });
  });

  describe("removeMemberWithRepairs", () => {
    it("replaces a removed host when auto-reassign is on", async () => {
      await autoReassign();

      await removeMemberWithRepairs(db, {
        callerRole: "organiser",
        eventId,
        memberId: bobHost.id,
        ...repairing,
      });

      const hosts = await hostsOf();

      expect(hosts).toHaveLength(1);
      expect(hosts).not.toContain(bobHost.id);
      expect((await current())?.needsAttention).toBe(false);
    });

    it("takes the host off and flags the meeting when auto-reassign is off", async () => {
      await removeMemberWithRepairs(db, {
        callerRole: "organiser",
        eventId,
        memberId: bobHost.id,
        ...repairing,
      });

      expect(await hostsOf()).toEqual([]);
      expect((await current())?.needsAttention).toBe(true);
    });

    it("leaves meetings that have started", async () => {
      await removeMemberWithRepairs(db, {
        callerRole: "organiser",
        eventId,
        memberId: bobHost.id,
        replyTo: alice.email,
        now: slot("01:15"),
      });

      expect(await hostsOf()).toEqual([bobHost.id]);
      expect((await current())?.needsAttention).toBe(false);
    });
  });

  describe("setBlocksWithRepairs", () => {
    it("replaces a host whose availability was withdrawn", async () => {
      await autoReassign();

      const blocks = await withdrawBob();

      expect(blocks).toEqual([]);
      expect(await hostsOf()).toHaveLength(1);
      expect(await hostsOf()).not.toContain(bobHost.id);
    });

    it("leaves a meeting arranged by hand that the change did not touch", async () => {
      await autoReassign();
      const byHand = await insertMeeting(db, {
        eventId,
        startsAt: `${DAY}T05:00:00Z`,
        endsAt: `${DAY}T05:30:00Z`,
        teamIds: [techId],
        hosts: [carolHost],
      });

      await withdrawBob();

      expect(await hostsOf(byHand.id)).toEqual([carolHost.id]);
      expect((await current(byHand.id))?.needsAttention).toBe(false);
    });

    it("flags a meeting whose room can no longer hold it", async () => {
      const roomA = await insertRoom(db, eventId, "Room A");
      await db.update(meeting).set({ format: "in_person", roomId: roomA.id });

      await setBlocksWithRepairs(db, {
        eventId,
        owner: { roomId: roomA.id },
        blocks: [],
        ...repairing,
      });

      expect((await current())?.needsAttention).toBe(true);
    });

    it("tells the guest and both hosts when a sent meeting's panel changes", async () => {
      await autoReassign();
      await db.update(meeting).set({ status: "sent" });
      const before = (await emailsSent(db)).length;

      await withdrawBob();

      const told = (await emailsSent(db)).slice(before);

      expect(told.map(({ subject }) => subject)).toEqual(
        new Array(3).fill("Meeting changed for Committee interviews")
      );
      expect(told.map(({ to }) => to)).toContain(gina.email);
      expect(told.map(({ to }) => to)).toContain(bob.email);
    });
  });

  describe("setMemberTeamsWithRepairs", () => {
    it("flags a meeting whose host left its team", async () => {
      // A host on no team is in All, which serves every team, so Bob moves to another.
      const design = await insertTeam(db, eventId, "Design");

      await setMemberTeamsWithRepairs(db, {
        eventId,
        memberId: bobHost.id,
        teamIds: [design.id],
        allTeams: false,
        ...repairing,
      });

      expect((await current())?.needsAttention).toBe(true);
    });
  });

  describe("updateEventWithRepairs", () => {
    it("tops up panels when each team needs more hosts", async () => {
      const updated = await updateEventWithRepairs(db, {
        eventId,
        settings: { ...eventSettings, hostsPerTeam: 2, autoReassign: true },
        ...repairing,
      });

      expect(updated.hostsPerTeam).toBe(2);
      expect(await hostsOf()).toHaveLength(2);
    });
  });
});
