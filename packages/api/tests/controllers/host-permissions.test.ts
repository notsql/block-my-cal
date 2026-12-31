import type { Database } from "@bmc/db";
import { newId } from "@bmc/db/lib/id";
import type { EventMember } from "@bmc/db/schema/event-member";
import type { Guest } from "@bmc/db/schema/guest";
import type { Meeting } from "@bmc/db/schema/meeting";
import type { Room } from "@bmc/db/schema/room";
import { call } from "@orpc/server";
import { beforeEach, describe, expect, it } from "vitest";

import type { Context } from "../../src/context";
import { appRouter } from "../../src/router";
import type { TestUser } from "../helpers/db";
import {
  addToTeams,
  contextFor,
  createTestDb,
  createUser,
  insertAccount,
  insertBlock,
  insertConnection,
  insertGuest,
  insertMeeting,
  insertMember,
  insertRoom,
} from "../helpers/db";
import { addItem } from "../helpers/form";
import { setUpBookableEvent, slot } from "../helpers/guest";

// Far enough ahead that the slots stay in the future.
const DAY = "2099-01-11";
const NOT_ON_EVENT = "NOT_FOUND: [event] Event not found";

// Alice is the organiser and on both meetings' panels; Bob and Carol are hosts.
describe("what a host may do", () => {
  let db: Database;
  let alice: TestUser;
  let bob: TestUser;
  let aliceMember: EventMember;
  let bobMember: EventMember;
  let carolMember: EventMember;
  let eventId: string;
  let techId: string;
  let gina: Guest;
  let hal: Guest;
  let draft: Meeting;
  let sent: Meeting;
  let room: Room;

  const as = (
    user: TestUser,
    overrides?: Partial<Context>
  ): { context: Context } => ({ context: contextFor(db, user, overrides) });

  const addHost = async (user: TestUser): Promise<EventMember> => {
    const member = await insertMember(db, {
      eventId,
      user,
      role: "host",
      status: "active",
    });
    await addToTeams(db, member.id, [techId]);
    await insertBlock(db, {
      eventId,
      memberId: member.id,
      startsAt: `${DAY}T01:00:00Z`,
      endsAt: `${DAY}T03:00:00Z`,
    });

    return member;
  };

  // What organisers and hosts may both do, in an order in which one can do it all.
  const sharedRights = (caller: {
    context: Context;
  }): Record<string, () => Promise<unknown>> => {
    const { meeting, meetingEdit, guest, room: rooms } = appRouter;
    const ofDraft = { eventId, meetingId: draft.id };

    return {
      "meeting.list": () => call(meeting.list, { eventId }, caller),
      "meeting.send": () =>
        call(meeting.send, { eventId, meetingIds: [draft.id] }, caller),
      "meetingEdit.options": () =>
        call(meetingEdit.options, { eventId }, caller),
      "meetingEdit.times": () => call(meetingEdit.times, ofDraft, caller),
      "meetingEdit.swapHost": () =>
        call(
          meetingEdit.swapHost,
          {
            ...ofDraft,
            fromMemberId: aliceMember.id,
            toMemberId: carolMember.id,
          },
          caller
        ),
      "meetingEdit.clearHost": () =>
        call(
          meetingEdit.clearHost,
          { ...ofDraft, memberId: carolMember.id },
          caller
        ),
      "meetingEdit.move": () =>
        call(
          meetingEdit.move,
          { ...ofDraft, startsAt: slot("02:00", DAY), roomId: null },
          caller
        ),
      "meetingEdit.reassign": () => call(meetingEdit.reassign, ofDraft, caller),
      "meeting.cancel": () => call(meeting.cancel, ofDraft, caller),
      "meeting.release": () =>
        call(
          meeting.release,
          { eventId, meetingId: sent.id, guestId: hal.id },
          caller
        ),
      "guest.invite": () =>
        call(guest.invite, { eventId, email: "ivy@example.com" }, caller),
      "guest.remove": () =>
        call(guest.remove, { eventId, guestId: hal.id }, caller),
      "room.create": () =>
        call(rooms.create, { eventId, name: "Room B" }, caller),
      "room.update": () =>
        call(rooms.update, { eventId, roomId: room.id, name: "Hall" }, caller),
      "room.delete": () =>
        call(rooms.delete, { eventId, roomId: room.id }, caller),
    };
  };

  // How each call ended, one after the other.
  const outcomesFor = async (caller: {
    context: Context;
  }): Promise<Record<string, string>> => {
    const outcomes: Record<string, string> = {};

    for (const [name, attempt] of Object.entries(sharedRights(caller))) {
      // biome-ignore lint/performance/noAwaitInLoops: each call follows the last.
      outcomes[name] = await attempt().then(
        () => "done",
        ({ code, message }) => `${code}: ${message}`
      );
    }

    return outcomes;
  };

  const allEndingIn = (outcome: string): Record<string, string> =>
    Object.fromEntries(
      Object.keys(sharedRights(as(alice))).map((name) => [name, outcome])
    );

  beforeEach(async () => {
    db = await createTestDb();
    ({
      alice,
      eventId,
      techId,
      host: aliceMember,
    } = await setUpBookableEvent(
      db,
      { startsOn: DAY, endsOn: "2099-01-12" },
      DAY
    ));
    bob = await createUser(db, "bob");
    bobMember = await addHost(bob);
    carolMember = await addHost(await createUser(db, "carol"));
    room = await insertRoom(db, eventId, "Room A");
    gina = await insertGuest(db, { eventId, status: "drafted" });
    hal = await insertGuest(db, {
      eventId,
      name: "Hal",
      email: "hal@example.com",
      status: "sent",
    });
    draft = await insertMeeting(db, {
      eventId,
      startsAt: `${DAY}T01:00:00Z`,
      endsAt: `${DAY}T01:30:00Z`,
      teamIds: [techId],
      hosts: [aliceMember],
      guestIds: [gina.id],
    });
    sent = await insertMeeting(db, {
      eventId,
      startsAt: `${DAY}T01:30:00Z`,
      endsAt: `${DAY}T02:00:00Z`,
      status: "sent",
      teamIds: [techId],
      hosts: [aliceMember],
      guestIds: [hal.id],
    });
    // A linked sheet, so that each change also queues a sync.
    const google = await insertAccount(db, {
      providerId: "google",
      scope: "https://www.googleapis.com/auth/drive.file",
      user: alice,
    });
    await insertConnection(db, {
      accountId: google.id,
      eventId,
      kind: "google-sheets",
      settings: { spreadsheetId: null, tabId: null, responsesTabId: null },
    });
  });

  it("lets a host do all an organiser runs the event with, counting the guest invite against their own limit", async () => {
    const invitesCounted: string[] = [];
    const caller = as(bob, {
      inviteLimits: {
        byUser: {
          limit: ({ key }) => {
            invitesCounted.push(key);
            return Promise.resolve({ success: true });
          },
        },
      },
    });

    expect(await outcomesFor(caller)).toEqual(allEndingIn("done"));

    expect(invitesCounted).toEqual([bob.id]);
  });

  it("lets an organiser do all of it, and hides the event from a stranger", async () => {
    const stranger = as(await createUser(db, "dave"));

    expect(await outcomesFor(stranger)).toEqual(allEndingIn(NOT_ON_EVENT));
    expect(await outcomesFor(as(alice))).toEqual(allEndingIn("done"));
  });

  it("lists every meeting and guest for a host who hosts none of them", async () => {
    const waiting = await insertGuest(db, {
      eventId,
      name: "Ivy",
      email: "ivy@example.com",
    });
    const { guest, meeting } = appRouter;

    const guests = await call(guest.list, { eventId }, as(bob));
    const meetings = await call(meeting.list, { eventId }, as(bob));

    expect(guests.map(({ id }) => id).toSorted()).toEqual(
      [gina.id, hal.id, waiting.id].toSorted()
    );
    expect(guests).toEqual(await call(guest.list, { eventId }, as(alice)));
    expect(meetings.map(({ id }) => id).toSorted()).toEqual(
      [draft.id, sent.id].toSorted()
    );
  });

  it("shows a host the answers of a guest they do not host, but of no unknown guest", async () => {
    const { id: itemId } = await addItem(db, alice, eventId, { label: "Year" });
    const answersOf = async (guestId: string) =>
      await call(appRouter.guest.answers, { eventId, guestId }, as(bob));

    expect(await answersOf(gina.id)).toEqual([
      { itemId, kind: "short_text", label: "Year", value: null },
    ]);
    await expect(answersOf(newId("gst"))).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("lets a host set their own availability, anyone else's and any room's", async () => {
    const blocks = [
      { startsAt: slot("04:00", DAY), endsAt: slot("05:00", DAY) },
    ];
    const owners = [
      { memberId: bobMember.id },
      { memberId: aliceMember.id },
      { roomId: room.id },
    ];
    const { list, set } = appRouter.availabilityBlock;

    for (const owner of owners) {
      // biome-ignore lint/performance/noAwaitInLoops: one call at a time.
      await call(set, { eventId, owner, blocks }, as(bob));

      expect(await call(list, { eventId, owner }, as(alice))).toMatchObject(
        blocks
      );
    }
  });
});
