import type { Database } from "@bmc/db";
import { beforeEach, describe, expect, it } from "vitest";

import {
  loadSnapshot,
  lockForAssignment,
} from "../../src/services/scheduling.service";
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
  insertTeam,
} from "../helpers/db";

const ms = (instant: string): number => Date.parse(instant);

describe("scheduling service", () => {
  let db: Database;
  let alice: TestUser;
  let eventId: string;

  beforeEach(async () => {
    db = await createTestDb();
    alice = await createUser(db, "alice");
    eventId = (
      await insertEvent(db, {
        groupCap: 3,
        hostsPerTeam: 2,
        format: "hybrid",
        requireRoom: true,
        autoReassign: true,
      })
    ).id;
  });

  describe("loadSnapshot", () => {
    it("loads the event's settings, teams, members and rooms with their blocks", async () => {
      const tech = await insertTeam(db, eventId, "Tech");
      const host = await insertMember(db, {
        eventId,
        user: alice,
        role: "host",
        status: "active",
      });
      const removed = await insertMember(db, {
        eventId,
        user: await createUser(db, "bob"),
        role: "host",
        status: "removed",
      });
      const roomA = await insertRoom(db, eventId, "Room A");
      await addToTeams(db, host.id, [tech.id]);
      await insertBlock(db, {
        eventId,
        memberId: host.id,
        startsAt: "2027-01-11T01:00:00Z",
        endsAt: "2027-01-11T03:00:00Z",
      });
      await insertBlock(db, {
        eventId,
        roomId: roomA.id,
        startsAt: "2027-01-11T02:00:00Z",
        endsAt: "2027-01-11T04:00:00Z",
      });

      const snapshot = await loadSnapshot(db, eventId);

      expect(snapshot.event).toMatchObject({
        slotMinutes: 30,
        timeZone: "Asia/Singapore",
        format: "hybrid",
        groupCap: 3,
        hostsPerTeam: 2,
        requireRoom: true,
        autoReassign: true,
      });
      expect(snapshot.teams).toEqual([{ id: tech.id }]);
      expect(snapshot.members).toEqual([
        {
          id: host.id,
          userId: alice.id,
          status: "active",
          allTeams: false,
          teamIds: [tech.id],
          blocks: [
            {
              startsAt: ms("2027-01-11T01:00:00Z"),
              endsAt: ms("2027-01-11T03:00:00Z"),
            },
          ],
        },
      ]);
      expect(snapshot.members.map(({ id }) => id)).not.toContain(removed.id);
      expect(snapshot.rooms).toEqual([
        {
          id: roomA.id,
          blocks: [
            {
              startsAt: ms("2027-01-11T02:00:00Z"),
              endsAt: ms("2027-01-11T04:00:00Z"),
            },
          ],
        },
      ]);
    });

    it("loads live meetings with their hosts, teams and guest count", async () => {
      const tech = await insertTeam(db, eventId, "Tech");
      const host = await insertMember(db, {
        eventId,
        user: alice,
        role: "host",
        status: "active",
      });
      const roomA = await insertRoom(db, eventId, "Room A");
      const guestA = await insertGuest(db, { eventId, email: "a@example.com" });
      const guestB = await insertGuest(db, { eventId, email: "b@example.com" });
      const live = await insertMeeting(db, {
        eventId,
        startsAt: "2027-01-11T02:00:00Z",
        endsAt: "2027-01-11T02:30:00Z",
        format: "in_person",
        roomId: roomA.id,
        teamIds: [tech.id],
        hosts: [host],
        guestIds: [guestA.id, guestB.id],
      });
      await insertMeeting(db, {
        eventId,
        startsAt: "2027-01-11T03:00:00Z",
        endsAt: "2027-01-11T03:30:00Z",
        status: "cancelled",
      });

      const snapshot = await loadSnapshot(db, eventId);

      expect(snapshot.meetings).toEqual([
        {
          id: live.id,
          startsAt: ms("2027-01-11T02:00:00Z"),
          endsAt: ms("2027-01-11T02:30:00Z"),
          format: "in_person",
          roomId: roomA.id,
          teamIds: [tech.id],
          teamSetKey: tech.id,
          guestCount: 2,
          hosts: [
            { memberId: host.id, assignedAt: expect.any(Number) as number },
          ],
        },
      ]);
    });

    it("lists the hosts' live meetings in other events as busy", async () => {
      const host = await insertMember(db, {
        eventId,
        user: alice,
        role: "host",
        status: "active",
      });
      const otherEventId = (await insertEvent(db)).id;
      const elsewhere = await insertMember(db, {
        eventId: otherEventId,
        user: alice,
        role: "host",
        status: "active",
      });
      await insertMeeting(db, {
        eventId: otherEventId,
        startsAt: "2027-01-11T05:00:00Z",
        endsAt: "2027-01-11T05:30:00Z",
        hosts: [elsewhere],
      });
      await insertMeeting(db, {
        eventId: otherEventId,
        startsAt: "2027-01-11T06:00:00Z",
        endsAt: "2027-01-11T06:30:00Z",
        status: "cancelled",
        hosts: [elsewhere],
      });
      await insertMeeting(db, {
        eventId,
        startsAt: "2027-01-11T07:00:00Z",
        endsAt: "2027-01-11T07:30:00Z",
        hosts: [host],
      });

      const snapshot = await loadSnapshot(db, eventId);

      expect(snapshot.busy).toEqual({
        [alice.id]: [
          {
            startsAt: ms("2027-01-11T05:00:00Z"),
            endsAt: ms("2027-01-11T05:30:00Z"),
          },
        ],
      });
    });

    it("leaves out the meetings elsewhere of hosts removed from the event", async () => {
      await insertMember(db, {
        eventId,
        user: alice,
        role: "host",
        status: "removed",
      });
      const otherEventId = (await insertEvent(db)).id;
      const elsewhere = await insertMember(db, {
        eventId: otherEventId,
        user: alice,
        role: "host",
        status: "active",
      });
      await insertMeeting(db, {
        eventId: otherEventId,
        startsAt: "2027-01-11T05:00:00Z",
        endsAt: "2027-01-11T05:30:00Z",
        hosts: [elsewhere],
      });

      const snapshot = await loadSnapshot(db, eventId);

      expect(snapshot.busy).toEqual({});
    });

    it("leaves out meetings elsewhere that ended before now and before the event's meetings", async () => {
      const host = await insertMember(db, {
        eventId,
        user: alice,
        role: "host",
        status: "active",
      });
      const otherEventId = (await insertEvent(db)).id;
      const elsewhere = await insertMember(db, {
        eventId: otherEventId,
        user: alice,
        role: "host",
        status: "active",
      });
      await insertMeeting(db, {
        eventId: otherEventId,
        startsAt: "2020-01-06T05:00:00Z",
        endsAt: "2020-01-06T05:30:00Z",
        hosts: [elsewhere],
      });
      await insertMeeting(db, {
        eventId: otherEventId,
        startsAt: "2021-01-06T05:00:00Z",
        endsAt: "2021-01-06T05:30:00Z",
        hosts: [elsewhere],
      });
      await insertMeeting(db, {
        eventId,
        startsAt: "2021-01-06T05:00:00Z",
        endsAt: "2021-01-06T05:30:00Z",
        hosts: [host],
      });

      const snapshot = await loadSnapshot(db, eventId);

      expect(snapshot.busy).toEqual({
        [alice.id]: [
          {
            startsAt: ms("2021-01-06T05:00:00Z"),
            endsAt: ms("2021-01-06T05:30:00Z"),
          },
        ],
      });
    });
  });

  describe("lockForAssignment", () => {
    it("takes the event and host locks inside a transaction", async () => {
      await insertMember(db, {
        eventId,
        user: alice,
        role: "host",
        status: "active",
      });

      await expect(
        db.transaction(async (tx) => await lockForAssignment(tx, eventId))
      ).resolves.toBeUndefined();
    });
  });
});
