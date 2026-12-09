import type { Database } from "@bmc/db";
import type { NewEvent } from "@bmc/db/schema/event";
import { event } from "@bmc/db/schema/event";
import { beforeEach, describe, expect, it } from "vitest";

import { listSlots, placeChoices } from "../../src/services/guest-slot.service";
import {
  createTestDb,
  insertEvent,
  insertGuest,
  insertTeam,
} from "../helpers/db";
import { NOW, setUpBookableEvent, slot } from "../helpers/guest";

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
});
