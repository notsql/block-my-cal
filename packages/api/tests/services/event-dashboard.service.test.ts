import type { Database } from "@bmc/db";
import { beforeEach, describe, expect, it } from "vitest";

import { getDashboard } from "../../src/services/event-dashboard.service";
import type { TestUser } from "../helpers/db";
import {
  createTestDb,
  createUser,
  insertEvent,
  insertGuest,
  insertMeeting,
  insertMember,
} from "../helpers/db";

describe("event dashboard service", () => {
  let db: Database;
  let alice: TestUser;
  let eventId: string;

  beforeEach(async () => {
    db = await createTestDb();
    alice = await createUser(db, "alice");
    eventId = (await insertEvent(db)).id;
  });

  it("counts guests by status, meetings per host and meetings needing attention", async () => {
    const host = await insertMember(db, {
      eventId,
      user: alice,
      role: "organiser",
      status: "active",
    });
    await insertMember(db, {
      eventId,
      user: await createUser(db, "bob"),
      role: "host",
      status: "removed",
    });
    await insertGuest(db, { eventId, email: "a@example.com", status: "sent" });
    await insertGuest(db, { eventId, email: "b@example.com", status: "sent" });
    await insertGuest(db, {
      eventId,
      email: "c@example.com",
      status: "unassigned",
    });
    const flagged = await insertMeeting(db, {
      eventId,
      startsAt: "2027-01-11T01:00:00Z",
      endsAt: "2027-01-11T01:30:00Z",
      hosts: [host],
      needsAttention: true,
    });
    await insertMeeting(db, {
      eventId,
      startsAt: "2027-01-11T02:00:00Z",
      endsAt: "2027-01-11T02:30:00Z",
      hosts: [host],
      status: "cancelled",
      needsAttention: true,
    });

    expect(await getDashboard(db, eventId)).toEqual({
      guestCounts: {
        invited: 0,
        submitted: 0,
        drafted: 0,
        sent: 2,
        accepted: 0,
        unassigned: 1,
        cancelled: 0,
      },
      hostLoads: [{ memberId: host.id, email: alice.email, meetingCount: 1 }],
      meetingsNeedingAttention: [flagged.id],
    });
  });
});
