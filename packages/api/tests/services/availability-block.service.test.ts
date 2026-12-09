import type { Database } from "@bmc/db";
import { newId } from "@bmc/db/lib/id";
import type { EventMember } from "@bmc/db/schema/event-member";
import { beforeEach, describe, expect, it } from "vitest";

import {
  listBlocks,
  setBlocks,
} from "../../src/services/availability-block.service";
import { createRoom } from "../../src/services/room.service";
import {
  createTestDb,
  createUser,
  insertEvent,
  insertMember,
} from "../helpers/db";

const at = (iso: string): Date => new Date(iso);

// The test event runs 11/01/2027 to 15/01/2027 in Asia/Singapore (UTC+8).
const morning = {
  startsAt: at("2027-01-11T01:00:00Z"),
  endsAt: at("2027-01-11T04:00:00Z"),
};
const afternoon = {
  startsAt: at("2027-01-11T06:00:00Z"),
  endsAt: at("2027-01-11T09:00:00Z"),
};

describe("availability block service", () => {
  let db: Database;
  let eventId: string;
  let host: EventMember;

  beforeEach(async () => {
    db = await createTestDb();
    eventId = (await insertEvent(db)).id;
    host = await insertMember(db, {
      eventId,
      user: await createUser(db, "bob"),
      role: "host",
      status: "active",
    });
  });

  describe("setBlocks", () => {
    it("stores a host's blocks, earliest first", async () => {
      const blocks = await setBlocks(db, {
        eventId,
        owner: { memberId: host.id },
        blocks: [afternoon, morning],
      });

      expect(
        blocks.map(({ startsAt, endsAt }) => ({ startsAt, endsAt }))
      ).toEqual([morning, afternoon]);
      expect(blocks[0]).not.toHaveProperty("createdAt");
    });

    it("replaces the earlier blocks", async () => {
      const owner = { memberId: host.id };
      await setBlocks(db, { eventId, owner, blocks: [morning] });

      await setBlocks(db, { eventId, owner, blocks: [afternoon] });

      const blocks = await listBlocks(db, { eventId, owner });

      expect(blocks).toMatchObject([afternoon]);
    });

    it("clears the blocks with an empty list", async () => {
      const owner = { memberId: host.id };
      await setBlocks(db, { eventId, owner, blocks: [morning] });

      await setBlocks(db, { eventId, owner, blocks: [] });

      expect(await listBlocks(db, { eventId, owner })).toEqual([]);
    });

    it("merges blocks that overlap or touch", async () => {
      const blocks = await setBlocks(db, {
        eventId,
        owner: { memberId: host.id },
        blocks: [
          {
            startsAt: at("2027-01-11T01:00:00Z"),
            endsAt: at("2027-01-11T02:15:00Z"),
          },
          {
            startsAt: at("2027-01-11T02:15:00Z"),
            endsAt: at("2027-01-11T03:00:00Z"),
          },
          {
            startsAt: at("2027-01-11T02:30:00Z"),
            endsAt: at("2027-01-11T04:00:00Z"),
          },
        ],
      });

      expect(blocks).toMatchObject([morning]);
    });

    it("keeps each owner's blocks apart", async () => {
      const room = await createRoom(db, { eventId, name: "Room A" });
      await setBlocks(db, {
        eventId,
        owner: { roomId: room.id },
        blocks: [afternoon],
      });

      await setBlocks(db, {
        eventId,
        owner: { memberId: host.id },
        blocks: [morning],
      });

      expect(
        await listBlocks(db, { eventId, owner: { roomId: room.id } })
      ).toMatchObject([afternoon]);
    });

    it("lets an invited host have availability", async () => {
      const invited = await insertMember(db, {
        eventId,
        user: await createUser(db, "carol"),
        role: "host",
        status: "invited",
      });

      const blocks = await setBlocks(db, {
        eventId,
        owner: { memberId: invited.id },
        blocks: [morning],
      });

      expect(blocks).toHaveLength(1);
    });

    it.each([
      [
        "before the first day",
        {
          startsAt: at("2027-01-10T15:00:00Z"),
          endsAt: at("2027-01-10T17:00:00Z"),
        },
      ],
      [
        "after the last day",
        {
          startsAt: at("2027-01-15T15:00:00Z"),
          endsAt: at("2027-01-15T17:00:00Z"),
        },
      ],
    ])("refuses a block %s", async (_case, block) => {
      await expect(
        setBlocks(db, {
          eventId,
          owner: { memberId: host.id },
          blocks: [block],
        })
      ).rejects.toMatchObject({
        code: "BAD_REQUEST",
        message:
          "[availabilityBlock] Availability must fall within the event's dates",
      });
    });

    it("accepts the whole first and last day in the event's time zone", async () => {
      const blocks = await setBlocks(db, {
        eventId,
        owner: { memberId: host.id },
        blocks: [
          {
            startsAt: at("2027-01-10T16:00:00Z"),
            endsAt: at("2027-01-15T16:00:00Z"),
          },
        ],
      });

      expect(blocks).toHaveLength(1);
    });

    it("has no last day when the event has no end date", async () => {
      const open = await insertEvent(db, { endsOn: null });
      const member = await insertMember(db, {
        eventId: open.id,
        user: await createUser(db, "dave"),
        role: "host",
        status: "active",
      });

      const blocks = await setBlocks(db, {
        eventId: open.id,
        owner: { memberId: member.id },
        blocks: [
          {
            startsAt: at("2028-06-01T01:00:00Z"),
            endsAt: at("2028-06-01T02:00:00Z"),
          },
        ],
      });

      expect(blocks).toHaveLength(1);
    });

    describe("on the day New York's clocks go forward", () => {
      // 14/03/2027 starts at 05:00Z (UTC-5) but ends at 04:00Z (UTC-4): a 23-hour day.
      let dstEventId: string;
      let dstMemberId: string;

      beforeEach(async () => {
        dstEventId = (
          await insertEvent(db, {
            timeZone: "America/New_York",
            startsOn: "2027-03-14",
            endsOn: "2027-03-14",
          })
        ).id;
        dstMemberId = (
          await insertMember(db, {
            eventId: dstEventId,
            user: await createUser(db, "grace"),
            role: "host",
            status: "active",
          })
        ).id;
      });

      it("accepts the whole 23-hour day", async () => {
        const blocks = await setBlocks(db, {
          eventId: dstEventId,
          owner: { memberId: dstMemberId },
          blocks: [
            {
              startsAt: at("2027-03-14T05:00:00Z"),
              endsAt: at("2027-03-15T04:00:00Z"),
            },
          ],
        });

        expect(blocks).toHaveLength(1);
      });

      it.each([
        [
          "before midnight at UTC-5",
          {
            startsAt: at("2027-03-14T04:30:00Z"),
            endsAt: at("2027-03-14T06:00:00Z"),
          },
        ],
        [
          "past midnight at UTC-4",
          {
            startsAt: at("2027-03-15T03:00:00Z"),
            endsAt: at("2027-03-15T04:30:00Z"),
          },
        ],
      ])("refuses a block %s", async (_case, block) => {
        await expect(
          setBlocks(db, {
            eventId: dstEventId,
            owner: { memberId: dstMemberId },
            blocks: [block],
          })
        ).rejects.toMatchObject({ code: "BAD_REQUEST" });
      });
    });

    it("hides a removed member", async () => {
      const removed = await insertMember(db, {
        eventId,
        user: await createUser(db, "erin"),
        role: "host",
        status: "removed",
      });

      await expect(
        setBlocks(db, {
          eventId,
          owner: { memberId: removed.id },
          blocks: [morning],
        })
      ).rejects.toMatchObject({
        code: "NOT_FOUND",
        message: "[availabilityBlock] Member not found",
      });
    });

    it("hides a member of another event", async () => {
      const other = await insertEvent(db);
      const elsewhere = await insertMember(db, {
        eventId: other.id,
        user: await createUser(db, "frank"),
        role: "host",
        status: "active",
      });

      await expect(
        setBlocks(db, {
          eventId,
          owner: { memberId: elsewhere.id },
          blocks: [morning],
        })
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });

    it("hides a room of another event", async () => {
      const other = await insertEvent(db);
      const room = await createRoom(db, { eventId: other.id, name: "Room A" });

      await expect(
        setBlocks(db, {
          eventId,
          owner: { roomId: room.id },
          blocks: [morning],
        })
      ).rejects.toMatchObject({
        code: "NOT_FOUND",
        message: "[availabilityBlock] Room not found",
      });
    });
  });

  describe("listBlocks", () => {
    it("hides an unknown room", async () => {
      await expect(
        listBlocks(db, { eventId, owner: { roomId: newId("room") } })
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });
});
