import type { Database } from "@bmc/db";
import type { NewEvent } from "@bmc/db/schema/event";
import { event } from "@bmc/db/schema/event";
import { guest as guestTable } from "@bmc/db/schema/guest";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import {
  listSlots,
  placeChoices,
  scheduleWaitingGuests,
} from "../../src/services/guest-slot.service";
import {
  createTestDb,
  insertEvent,
  insertGuest,
  insertTeam,
} from "../helpers/db";
import {
  meetingsOf,
  NOW,
  setUpBookableEvent,
  slot,
  submitAs,
} from "../helpers/guest";

describe("guest slot service", () => {
  let db: Database;
  let eventId: string;
  let slug: string;
  let techId: string;

  const setUp = async (values: Partial<NewEvent> = {}) => {
    ({ eventId, slug, techId } = await setUpBookableEvent(db, values));
  };

  beforeEach(async () => {
    db = await createTestDb();
  });

  describe("listSlots", () => {
    beforeEach(async () => {
      await setUp();
    });

    it("lists the times a guest choosing these teams could book", async () => {
      expect(
        await listSlots(db, { slug, teamIds: [techId], now: NOW })
      ).toEqual([slot("01:00"), slot("01:30"), slot("02:00"), slot("02:30")]);
    });

    it("leaves out times that have started", async () => {
      expect(
        await listSlots(db, {
          slug,
          teamIds: [techId],
          now: slot("01:45"),
        })
      ).toEqual([slot("02:00"), slot("02:30")]);
    });

    it("refuses a team from another event", async () => {
      const otherEvent = await insertEvent(db);
      const other = await insertTeam(db, otherEvent.id, "Other");

      await expect(
        listSlots(db, { slug, teamIds: [other.id], now: NOW })
      ).rejects.toMatchObject({
        code: "NOT_FOUND",
        message: "[guestSlot] Team not found",
      });
    });

    it("refuses more teams than the event allows", async () => {
      await db.update(event).set({ maxTeams: 1 });
      const design = await insertTeam(db, eventId, "Design");

      await expect(
        listSlots(db, { slug, teamIds: [techId, design.id], now: NOW })
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });

    it("hides an event that is not open", async () => {
      await db.update(event).set({ status: "draft" });

      await expect(
        listSlots(db, { slug, teamIds: [techId], now: NOW })
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });

  describe("placeChoices", () => {
    beforeEach(async () => {
      await setUp();
    });

    it("checks the event under the lock, refusing one closed since the caller read it", async () => {
      const guest = await insertGuest(db, { eventId });
      await db.update(event).set({ status: "closed" });

      await expect(
        db.transaction(
          async (tx) =>
            await placeChoices(tx, eventId, guest.id, {
              teamIds: [techId],
              slotStarts: [slot("01:00")],
              now: NOW,
            })
        )
      ).rejects.toMatchObject({
        code: "BAD_REQUEST",
        message: "[guestSlot] This event is not taking bookings",
      });
    });

    it("checks the teams under the lock, refusing more than the event now allows", async () => {
      const guest = await insertGuest(db, { eventId });
      const design = await insertTeam(db, eventId, "Design");
      await db.update(event).set({ maxTeams: 1 });

      await expect(
        db.transaction(
          async (tx) =>
            await placeChoices(tx, eventId, guest.id, {
              teamIds: [techId, design.id],
              slotStarts: [slot("01:00")],
              now: NOW,
            })
        )
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });
  });

  describe("scheduleWaitingGuests", () => {
    const submit = async (email: string, slotStarts: Date[]) => {
      await submitAs(db, { slug, email, teamIds: [techId], slotStarts });

      const found = await db.query.guest.findFirst({ where: { email } });

      if (!found) {
        throw new Error("Guest was not created");
      }

      return found;
    };
    const statusOf = async (guestId: string) =>
      (await db.query.guest.findFirst({ where: { id: guestId } }))?.status;

    beforeEach(async () => {
      await setUp({
        mode: "bulk",
        bulkDeadline: new Date("2027-01-10T12:00:00Z"),
      });
    });

    it("drafts a meeting for each waiting guest, never two on one host at once", async () => {
      const gina = await submit("gina@example.com", [slot("01:00")]);
      const hal = await submit("hal@example.com", [
        slot("01:00"),
        slot("01:30"),
      ]);

      const result = await scheduleWaitingGuests(db, { eventId, now: NOW });

      expect(result).toEqual({ scheduled: 2, unplaced: 0 });
      expect(
        (await meetingsOf(db, eventId)).map(({ startsAt, meetingGuests }) => ({
          startsAt,
          guestIds: meetingGuests.map(({ guestId }) => guestId),
        }))
      ).toEqual([
        { startsAt: slot("01:00"), guestIds: [gina.id] },
        { startsAt: slot("01:30"), guestIds: [hal.id] },
      ]);
      expect(await statusOf(gina.id)).toBe("drafted");
      expect(await statusOf(hal.id)).toBe("drafted");
    });

    it("puts a later guest into a group meeting drafted earlier in the same run", async () => {
      await db.update(event).set({ groupCap: 2 });
      const gina = await submit("gina@example.com", [slot("01:00")]);
      const hal = await submit("hal@example.com", [slot("01:00")]);

      expect(await scheduleWaitingGuests(db, { eventId, now: NOW })).toEqual({
        scheduled: 2,
        unplaced: 0,
      });
      expect(
        (await meetingsOf(db, eventId)).map(({ meetingGuests }) =>
          meetingGuests.map(({ guestId }) => guestId).sort()
        )
      ).toEqual([[gina.id, hal.id].sort()]);
    });

    it("serves guests in the order they submitted, leaving those it cannot place waiting", async () => {
      const gina = await submit("gina@example.com", [slot("01:00")]);
      const hal = await submit("hal@example.com", [slot("01:00")]);
      await db
        .update(guestTable)
        .set({ submittedAt: new Date("2027-01-09T00:00:00Z") })
        .where(eq(guestTable.id, hal.id));

      const result = await scheduleWaitingGuests(db, { eventId, now: NOW });

      expect(result).toEqual({ scheduled: 1, unplaced: 1 });
      expect(await statusOf(hal.id)).toBe("drafted");
      expect(await statusOf(gina.id)).toBe("submitted");
    });

    it("places unassigned guests too", async () => {
      const gina = await submit("gina@example.com", [slot("01:00")]);
      await db
        .update(guestTable)
        .set({ status: "unassigned" })
        .where(eq(guestTable.id, gina.id));

      expect(await scheduleWaitingGuests(db, { eventId, now: NOW })).toEqual({
        scheduled: 1,
        unplaced: 0,
      });
      expect(await statusOf(gina.id)).toBe("drafted");
    });

    it("leaves out guests who have not chosen times", async () => {
      const invited = await insertGuest(db, { eventId, status: "invited" });

      expect(await scheduleWaitingGuests(db, { eventId, now: NOW })).toEqual({
        scheduled: 0,
        unplaced: 0,
      });
      expect(await statusOf(invited.id)).toBe("invited");
      expect(await meetingsOf(db, eventId)).toEqual([]);
    });

    it("does not place a guest at a time that has started", async () => {
      const gina = await submit("gina@example.com", [slot("01:00")]);

      expect(
        await scheduleWaitingGuests(db, { eventId, now: slot("01:15") })
      ).toEqual({ scheduled: 0, unplaced: 1 });
      expect(await statusOf(gina.id)).toBe("submitted");
    });
  });
});
