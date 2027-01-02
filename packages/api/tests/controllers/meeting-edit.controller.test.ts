import type { Database } from "@bmc/db";
import type { EventMember } from "@bmc/db/schema/event-member";
import { call } from "@orpc/server";
import { beforeEach, describe, expect, it } from "vitest";

import { appRouter } from "../../src/router";
import type { TestUser } from "../helpers/db";
import {
  addToTeams,
  contextFor,
  createTestDb,
  createUser,
  insertEvent,
  insertMeeting,
  insertMember,
} from "../helpers/db";
import {
  interviewsAt,
  meetingsOf,
  setUpBookableEvent,
  slot,
  submitAs,
} from "../helpers/guest";

// Far enough ahead that the slots stay in the future.
const DAY = "2099-01-11";

describe("meeting edit controller", () => {
  let db: Database;
  let alice: TestUser;
  let host: EventMember;
  let bobHost: EventMember;
  let eventId: string;
  let meetingId: string;

  beforeEach(async () => {
    db = await createTestDb();
    let slug: string;
    let techId: string;
    ({ alice, eventId, slug, techId, host } = await setUpBookableEvent(
      db,
      { startsOn: DAY, endsOn: "2099-01-12" },
      DAY
    ));
    bobHost = await insertMember(db, {
      eventId,
      user: await createUser(db, "bob"),
      role: "host",
      status: "active",
    });
    await addToTeams(db, bobHost.id, [techId]);
    await submitAs(db, {
      slug,
      email: "gina@example.com",
      teamIds: [techId],
      times: interviewsAt(slot("01:00", DAY)),
    });
    meetingId = (await meetingsOf(db, eventId))[0]?.id ?? "";
  });

  it("swaps a host, returning the warnings", async () => {
    const edited = await call(
      appRouter.meetingEdit.swapHost,
      { eventId, meetingId, fromMemberId: host.id, toMemberId: bobHost.id },
      { context: contextFor(db, alice) }
    );

    expect(edited.warnings).toEqual([
      { kind: "host_unavailable", memberId: bobHost.id },
    ]);
  });

  it("lists what each meeting could be changed to", async () => {
    const options = await call(
      appRouter.meetingEdit.options,
      { eventId },
      { context: contextFor(db, alice) }
    );

    expect(options).toEqual([
      {
        meetingId,
        startsAts: [slot("01:00", DAY)],
        hostIds: [host.id],
        roomIds: [],
      },
    ]);
  });

  it("lists the times a meeting could be held", async () => {
    const times = await call(
      appRouter.meetingEdit.times,
      { eventId, meetingId },
      { context: contextFor(db, alice) }
    );

    expect(times[0]).toEqual(slot("01:00", DAY));
  });

  it("cannot reach a meeting of another event", async () => {
    const other = await insertEvent(db);
    const stranger = await insertMeeting(db, {
      eventId: other.id,
      startsAt: `${DAY}T01:00:00Z`,
      endsAt: `${DAY}T01:30:00Z`,
    });

    await expect(
      call(
        appRouter.meetingEdit.move,
        {
          eventId,
          meetingId: stranger.id,
          startsAt: slot("02:00", DAY),
          roomId: null,
        },
        { context: contextFor(db, alice) }
      )
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("reassigns a meeting", async () => {
    const edited = await call(
      appRouter.meetingEdit.reassign,
      { eventId, meetingId },
      { context: contextFor(db, alice) }
    );

    expect(edited.warnings).toEqual([]);
  });
});
