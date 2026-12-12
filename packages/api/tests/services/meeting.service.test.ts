import type { Database } from "@bmc/db";
import { beforeEach, describe, expect, it } from "vitest";

import { listMeetings } from "../../src/services/meeting.service";
import type { TestUser } from "../helpers/db";
import {
  createTestDb,
  createUser,
  insertEvent,
  insertGuest,
  insertMeeting,
  insertMember,
  insertRoom,
  insertTeam,
} from "../helpers/db";

describe("meeting service", () => {
  let db: Database;
  let alice: TestUser;
  let eventId: string;

  beforeEach(async () => {
    db = await createTestDb();
    alice = await createUser(db, "alice");
    eventId = (await insertEvent(db)).id;
  });

  describe("listMeetings", () => {
    it("lists the event's meetings, earliest first, with their room, teams, hosts and guests", async () => {
      const host = await insertMember(db, {
        eventId,
        user: alice,
        role: "host",
        status: "active",
      });
      const tech = await insertTeam(db, eventId, "Tech");
      const roomA = await insertRoom(db, eventId, "Room A");
      const gina = await insertGuest(db, { eventId, status: "sent" });
      const later = await insertMeeting(db, {
        eventId,
        startsAt: "2027-01-11T02:00:00Z",
        endsAt: "2027-01-11T02:30:00Z",
      });
      const earlier = await insertMeeting(db, {
        eventId,
        startsAt: "2027-01-11T01:00:00Z",
        endsAt: "2027-01-11T01:30:00Z",
        format: "in_person",
        roomId: roomA.id,
        status: "sent",
        teamIds: [tech.id],
        hosts: [host],
        guestIds: [gina.id],
      });

      const meetings = await listMeetings(db, eventId);

      expect(meetings.map(({ id }) => id)).toEqual([earlier.id, later.id]);
      expect(meetings[0]).toEqual({
        id: earlier.id,
        eventId,
        startsAt: new Date("2027-01-11T01:00:00Z"),
        endsAt: new Date("2027-01-11T01:30:00Z"),
        format: "in_person",
        status: "sent",
        needsAttention: false,
        sentAt: null,
        room: { id: roomA.id, name: "Room A" },
        teamIds: [tech.id],
        hosts: [{ memberId: host.id, email: alice.email, name: "alice" }],
        guests: [
          { id: gina.id, name: "Gina", email: gina.email, acceptedAt: null },
        ],
      });
    });

    it("lists only the meetings a member hosts when asked", async () => {
      const host = await insertMember(db, {
        eventId,
        user: alice,
        role: "host",
        status: "active",
      });
      const hosted = await insertMeeting(db, {
        eventId,
        startsAt: "2027-01-11T01:00:00Z",
        endsAt: "2027-01-11T01:30:00Z",
        hosts: [host],
      });
      await insertMeeting(db, {
        eventId,
        startsAt: "2027-01-11T02:00:00Z",
        endsAt: "2027-01-11T02:30:00Z",
      });

      const mine = await listMeetings(db, eventId, { hostMemberId: host.id });

      expect(mine.map(({ id }) => id)).toEqual([hosted.id]);
    });

    it("lists only meetings of a status that end after a time when asked", async () => {
      const sentLater = await insertMeeting(db, {
        eventId,
        startsAt: "2027-01-11T02:00:00Z",
        endsAt: "2027-01-11T02:30:00Z",
        status: "sent",
      });
      await insertMeeting(db, {
        eventId,
        startsAt: "2027-01-11T01:00:00Z",
        endsAt: "2027-01-11T01:30:00Z",
        status: "sent",
      });
      await insertMeeting(db, {
        eventId,
        startsAt: "2027-01-11T03:00:00Z",
        endsAt: "2027-01-11T03:30:00Z",
      });

      const found = await listMeetings(db, eventId, {
        status: "sent",
        endsAfter: new Date("2027-01-11T01:30:00Z"),
      });

      expect(found.map(({ id }) => id)).toEqual([sentLater.id]);
    });

    it("leaves out another event's meetings", async () => {
      const other = await insertEvent(db);
      await insertMeeting(db, {
        eventId: other.id,
        startsAt: "2027-01-11T01:00:00Z",
        endsAt: "2027-01-11T01:30:00Z",
      });

      expect(await listMeetings(db, eventId)).toEqual([]);
    });
  });
});
