import type { Database } from "@bmc/db";
import { call } from "@orpc/server";
import { beforeEach, describe, expect, it } from "vitest";

import type { RateLimiter } from "../../src/context";
import { appRouter } from "../../src/router";
import { contextFor, createTestDb } from "../helpers/db";
import { setUpBookableEvent, slot } from "../helpers/guest";

// Far enough ahead that the slots stay in the future.
const DAY = "2099-01-11";

// Records the keys it is asked about and refuses them all.
const refusing = (keys: string[]): RateLimiter => ({
  limit: ({ key }) => {
    keys.push(key);
    return Promise.resolve({ success: false });
  },
});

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

    it("rejects no teams", async () => {
      await expect(
        call(
          appRouter.guestSlot.list,
          { slug, teamIds: [] },
          { context: contextFor(db, null) }
        )
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });
  });
});
