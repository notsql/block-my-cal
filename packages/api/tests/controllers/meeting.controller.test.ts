import type { Database } from "@bmc/db";
import { newId } from "@bmc/db/lib/id";
import { call } from "@orpc/server";
import { beforeEach, describe, expect, it } from "vitest";

import { appRouter } from "../../src/router";
import type { TestUser } from "../helpers/db";
import {
  contextFor,
  createTestDb,
  createUser,
  insertGuest,
  insertMember,
} from "../helpers/db";
import {
  lastEmailedGuest,
  meetingsOf,
  setUpBookableEvent,
  slot,
  submitAs,
} from "../helpers/guest";

// Far enough ahead that the slots stay in the future.
const DAY = "2099-01-11";

describe("meeting controller", () => {
  let db: Database;
  let alice: TestUser;
  let eventId: string;
  let meetingId: string;

  beforeEach(async () => {
    db = await createTestDb();
    let slug: string;
    let techId: string;
    ({ alice, eventId, slug, techId } = await setUpBookableEvent(
      db,
      { startsOn: DAY, endsOn: "2099-01-12" },
      DAY
    ));
    await submitAs(db, {
      slug,
      email: "gina@example.com",
      teamIds: [techId],
      slotStarts: [slot("01:00", DAY)],
    });
    meetingId = (await meetingsOf(db, eventId))[0]?.id ?? "";
  });

  it("hides the event's meetings from someone who is not a member", async () => {
    const bob = await createUser(db, "bob");

    await expect(
      call(
        appRouter.meeting.list,
        { eventId },
        { context: contextFor(db, bob) }
      )
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("lists the caller's own meetings", async () => {
    const bob = await createUser(db, "bob");
    await insertMember(db, {
      eventId,
      user: bob,
      role: "host",
      status: "active",
    });

    const [aliceMine, bobMine] = await Promise.all([
      call(
        appRouter.meeting.listMine,
        { eventId },
        { context: contextFor(db, alice) }
      ),
      call(
        appRouter.meeting.listMine,
        { eventId },
        { context: contextFor(db, bob) }
      ),
    ]);

    expect(aliceMine.map(({ id }) => id)).toEqual([meetingId]);
    expect(bobMine).toEqual([]);
  });

  it("lets an organiser send, cancel and release, recording who sent", async () => {
    const context = { context: contextFor(db, alice) };

    const [sent] = await call(
      appRouter.meeting.send,
      { eventId, meetingIds: [meetingId] },
      context
    );
    const guest = await lastEmailedGuest(db);
    await call(
      appRouter.meeting.release,
      { eventId, meetingId, guestId: guest.id },
      context
    );

    expect(sent?.status).toBe("sent");
    expect((await meetingsOf(db, eventId))[0]).toMatchObject({
      status: "cancelled",
      sentBy: alice.id,
    });
  });

  it("cancels a meeting", async () => {
    const cancelled = await call(
      appRouter.meeting.cancel,
      { eventId, meetingId },
      { context: contextFor(db, alice) }
    );

    expect(cancelled.status).toBe("cancelled");
  });

  it("shows the dashboard to members only", async () => {
    const bob = await createUser(db, "bob");

    await expect(
      call(
        appRouter.event.dashboard,
        { eventId },
        { context: contextFor(db, bob) }
      )
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(
      (
        await call(
          appRouter.event.dashboard,
          { eventId },
          { context: contextFor(db, alice) }
        )
      ).meetingsNeedingAttention
    ).toEqual([]);
  });

  it("lets only organisers schedule every waiting guest", async () => {
    const bob = await createUser(db, "bob");
    await insertMember(db, {
      eventId,
      user: bob,
      role: "host",
      status: "active",
    });

    await expect(
      call(
        appRouter.meeting.scheduleAll,
        { eventId },
        { context: contextFor(db, bob) }
      )
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(
      await call(
        appRouter.meeting.scheduleAll,
        { eventId },
        { context: contextFor(db, alice) }
      )
    ).toEqual({ scheduled: 0, unplaced: 0 });
  });

  describe("scheduleGuests", () => {
    it("is only for organisers", async () => {
      const waiting = await insertGuest(db, {
        eventId,
        email: "hal@example.com",
      });
      const bob = await createUser(db, "bob");
      const input = { eventId, guestIds: [waiting.id] };

      await expect(
        call(appRouter.meeting.scheduleGuests, input, {
          context: contextFor(db, bob),
        })
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
      await insertMember(db, {
        eventId,
        user: bob,
        role: "host",
        status: "active",
      });
      await expect(
        call(appRouter.meeting.scheduleGuests, input, {
          context: contextFor(db, bob),
        })
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
      expect(
        (await db.query.guest.findFirst({ where: { id: waiting.id } }))?.status
      ).toBe("submitted");
    });

    it("schedules only the guests given", async () => {
      // Neither has chosen a time, so neither can be placed.
      const hal = await insertGuest(db, { eventId, email: "hal@example.com" });
      const ivy = await insertGuest(db, { eventId, email: "ivy@example.com" });

      expect(
        await call(
          appRouter.meeting.scheduleGuests,
          { eventId, guestIds: [hal.id] },
          { context: contextFor(db, alice) }
        )
      ).toEqual({ scheduled: 0, unplaced: 1 });

      const statusOf = async (id: string) =>
        (await db.query.guest.findFirst({ where: { id } }))?.status;
      expect(await statusOf(hal.id)).toBe("unassigned");
      expect(await statusOf(ivy.id)).toBe("submitted");
    });

    it("takes up to 200 guests", async () => {
      expect(
        await call(
          appRouter.meeting.scheduleGuests,
          {
            eventId,
            guestIds: Array.from({ length: 200 }, () => newId("gst")),
          },
          { context: contextFor(db, alice) }
        )
      ).toEqual({ scheduled: 0, unplaced: 0 });
    });

    it.each<[string, () => string[]]>([
      ["no guests", () => []],
      ["201 guests", () => Array.from({ length: 201 }, () => newId("gst"))],
      ["an ID that is not a guest's", () => [newId("mtg")]],
    ])("refuses %s", async (_case, guestIds) => {
      await expect(
        call(
          appRouter.meeting.scheduleGuests,
          { eventId, guestIds: guestIds() },
          { context: contextFor(db, alice) }
        )
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });
  });
});
