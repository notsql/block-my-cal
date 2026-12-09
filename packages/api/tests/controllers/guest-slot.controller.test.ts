import type { Database } from "@bmc/db";
import { call } from "@orpc/server";
import { beforeEach, describe, expect, it } from "vitest";

import { appRouter } from "../../src/router";
import { contextFor, createTestDb } from "../helpers/db";
import { setUpBookableEvent, slot } from "../helpers/guest";

// Far enough ahead that the slots stay in the future.
const DAY = "2099-01-11";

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
