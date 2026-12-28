import type { Database } from "@bmc/db";
import { event } from "@bmc/db/schema/event";
import { call } from "@orpc/server";
import { beforeEach, describe, expect, it } from "vitest";

import { appRouter } from "../../src/router";
import { contextFor, createTestDb, refusing } from "../helpers/db";
import {
  DEADLINE_PASSED,
  lastEmailedToken,
  setLateChanges,
  setUpBookableEvent,
  slot,
} from "../helpers/guest";

// Far enough ahead that the slots stay in the future.
const DAY = "2099-01-11";

// Records the keys it is asked about and refuses them all.
describe("guest slot controller", () => {
  let db: Database;
  let slug: string;
  let techId: string;

  beforeEach(async () => {
    db = await createTestDb();
    ({ slug, techId } = await setUpBookableEvent(
      db,
      { startsOn: DAY, endsOn: "2099-01-12" },
      DAY
    ));
  });

  describe("list", () => {
    it("needs no session", async () => {
      const slots = await call(
        appRouter.guestSlot.list,
        { slug, teamIds: [techId] },
        { context: contextFor(db, null) }
      );

      expect(slots).toEqual([
        slot("01:00", DAY),
        slot("01:30", DAY),
        slot("02:00", DAY),
        slot("02:30", DAY),
      ]);
    });

    it("is limited by the caller's IP", async () => {
      const keys: string[] = [];

      await expect(
        call(
          appRouter.guestSlot.list,
          { slug, teamIds: [techId] },
          {
            context: contextFor(db, null, {
              slotLimits: { byIp: refusing(keys) },
            }),
          }
        )
      ).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
      expect(keys).toEqual(["203.0.113.7"]);
    });

    it("is not limited when the caller's IP is unknown", async () => {
      const slots = await call(
        appRouter.guestSlot.list,
        { slug, teamIds: [techId] },
        {
          context: contextFor(db, null, {
            clientIp: null,
            slotLimits: { byIp: refusing([]) },
          }),
        }
      );

      expect(slots).toHaveLength(4);
    });

    it("opens after the deadline only to the link of a guest who has booked", async () => {
      const list = async (guestToken?: string) =>
        await call(
          appRouter.guestSlot.list,
          { slug, teamIds: [techId], token: guestToken },
          { context: contextFor(db, null) }
        );
      await call(
        appRouter.guestBooking.submit,
        {
          slug,
          name: "Gina",
          email: "gina@example.com",
          teamIds: [techId],
          slotStarts: [slot("01:00", DAY)],
        },
        { context: contextFor(db, null) }
      );
      const token = await lastEmailedToken(db);
      await db
        .update(event)
        .set({ bulkDeadline: new Date("2020-01-01T00:00:00Z") });
      await setLateChanges(db, true);

      expect(await list(token)).toContainEqual(slot("02:00", DAY));
      await expect(list()).rejects.toMatchObject(DEADLINE_PASSED);
      await expect(list("tok_unknown")).rejects.toMatchObject(DEADLINE_PASSED);
    });

    // No teams is the All team, and the only host here is on Tech alone.
    it("lists the All team's times for no teams", async () => {
      const slots = await call(
        appRouter.guestSlot.list,
        { slug, teamIds: [] },
        { context: contextFor(db, null) }
      );

      expect(slots).toEqual([]);
    });
  });

  describe("listOpen", () => {
    // No teams is the All team, whose times nobody here is free for.
    it("lists the event's times when nobody is free, without a session", async () => {
      const slots = await call(
        appRouter.guestSlot.listOpen,
        { slug, teamIds: [] },
        { context: contextFor(db, null) }
      );

      // Two whole days in Singapore.
      expect(slots).toHaveLength(96);
      expect(slots[0]).toEqual(slot("16:00", "2099-01-10"));
      expect(slots.at(-1)).toEqual(slot("15:30", "2099-01-12"));
    });

    it("is limited by the caller's IP", async () => {
      const keys: string[] = [];

      await expect(
        call(
          appRouter.guestSlot.listOpen,
          { slug, teamIds: [] },
          {
            context: contextFor(db, null, {
              slotLimits: { byIp: refusing(keys) },
            }),
          }
        )
      ).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
      expect(keys).toEqual(["203.0.113.7"]);
    });
  });
});
