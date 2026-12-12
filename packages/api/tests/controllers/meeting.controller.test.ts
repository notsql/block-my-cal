import type { Database } from "@bmc/db";
import { call } from "@orpc/server";
import { beforeEach, describe, expect, it } from "vitest";

import { appRouter } from "../../src/router";
import type { TestUser } from "../helpers/db";
import {
  contextFor,
  createTestDb,
  createUser,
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

  it("lets a host send, cancel and release, recording who sent", async () => {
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
});
