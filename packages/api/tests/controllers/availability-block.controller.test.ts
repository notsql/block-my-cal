import type { Database } from "@bmc/db";
import { newId } from "@bmc/db/lib/id";
import type { EventMember } from "@bmc/db/schema/event-member";
import { call } from "@orpc/server";
import { beforeEach, describe, expect, it } from "vitest";

import { appRouter } from "../../src/router";
import type { TestUser } from "../helpers/db";
import {
  contextFor,
  createTestDb,
  createUser,
  insertEvent,
  insertMember,
} from "../helpers/db";

const morning = {
  startsAt: new Date("2027-01-11T01:00:00Z"),
  endsAt: new Date("2027-01-11T04:00:00Z"),
};

describe("availabilityBlock controller", () => {
  let db: Database;
  let alice: TestUser;
  let eventId: string;
  let member: EventMember;

  beforeEach(async () => {
    db = await createTestDb();
    alice = await createUser(db, "alice");
    eventId = (await insertEvent(db)).id;
    member = await insertMember(db, {
      eventId,
      user: alice,
      role: "host",
      status: "active",
    });
  });

  describe("set", () => {
    it("lets a host set availability and read it back", async () => {
      const owner = { memberId: member.id };

      await call(
        appRouter.availabilityBlock.set,
        { eventId, owner, blocks: [morning] },
        { context: contextFor(db, alice) }
      );

      const blocks = await call(
        appRouter.availabilityBlock.list,
        { eventId, owner },
        { context: contextFor(db, alice) }
      );

      expect(blocks).toMatchObject([morning]);
    });

    it.each([
      [
        "a block that ends before it starts",
        () => ({
          owner: { memberId: member.id },
          blocks: [{ startsAt: morning.endsAt, endsAt: morning.startsAt }],
        }),
      ],
      [
        "an empty block",
        () => ({
          owner: { memberId: member.id },
          blocks: [{ startsAt: morning.startsAt, endsAt: morning.startsAt }],
        }),
      ],
      [
        "both owners",
        () => ({
          owner: { memberId: member.id, roomId: newId("room") },
          blocks: [morning],
        }),
      ],
      [
        "an owner ID of another kind",
        () => ({ owner: { memberId: newId("team") }, blocks: [morning] }),
      ],
      [
        "more than 500 blocks",
        () => ({
          owner: { memberId: member.id },
          blocks: Array.from({ length: 501 }, () => morning),
        }),
      ],
    ])("rejects %s", async (_case, build) => {
      await expect(
        call(
          appRouter.availabilityBlock.set,
          { eventId, ...build() },
          { context: contextFor(db, alice) }
        )
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });

    it("rejects no owner", async () => {
      await expect(
        call(
          appRouter.availabilityBlock.set,
          // @ts-expect-error the client types refuse this too; the server must as well
          { eventId, owner: {}, blocks: [morning] },
          { context: contextFor(db, alice) }
        )
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });
  });

  describe("list", () => {
    it("hides the event from someone who is not a member", async () => {
      const bob = await createUser(db, "bob");

      await expect(
        call(
          appRouter.availabilityBlock.list,
          { eventId, owner: { memberId: member.id } },
          { context: contextFor(db, bob) }
        )
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });
});
