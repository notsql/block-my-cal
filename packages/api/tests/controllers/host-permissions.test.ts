import type { Database } from "@bmc/db";
import { newId } from "@bmc/db/lib/id";
import type { EventMember } from "@bmc/db/schema/event-member";
import type { Guest } from "@bmc/db/schema/guest";
import type { Meeting } from "@bmc/db/schema/meeting";
import type { Room } from "@bmc/db/schema/room";
import type { PGlite } from "@electric-sql/pglite";
import { call } from "@orpc/server";
import { beforeEach, describe, expect, it } from "vitest";

import type { Context } from "../../src/context";
import { appRouter } from "../../src/router";
import type { TestUser } from "../helpers/db";
import {
  addToTeams,
  contextFor,
  createTestDbWithClient,
  createUser,
  everythingIn,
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
const ORGANISERS_ONLY = "FORBIDDEN: [event] Only organisers can do this";
const NOT_ON_EVENT = "NOT_FOUND: [event] Event not found";

// Alice is the organiser and on both meetings' panels; Bob and Carol are hosts.
describe("what a host may do", () => {
  let client: PGlite;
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

  // Everything only an organiser may do, in an order in which one can do it all.
  const organisersOnly = (caller: {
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

    for (const [name, attempt] of Object.entries(organisersOnly(caller))) {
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
      Object.keys(organisersOnly(as(alice))).map((name) => [name, outcome])
    );

  beforeEach(async () => {
    ({ client, db } = await createTestDbWithClient());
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
    // A linked sheet, so that a change let through would queue a sync.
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

  it("refuses a host what only organisers can do, changing nothing and using up no invite", async () => {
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
    const before = await everythingIn(client);

    expect(await outcomesFor(caller)).toEqual(allEndingIn(ORGANISERS_ONLY));

    expect(await everythingIn(client)).toEqual(before);
    expect(invitesCounted).toEqual([]);
  });

  it("lets an organiser do all of it, and hides the event from a stranger", async () => {
    const stranger = as(await createUser(db, "dave"));

    expect(await outcomesFor(stranger)).toEqual(allEndingIn(NOT_ON_EVENT));
    expect(await outcomesFor(as(alice))).toEqual(allEndingIn("done"));
  });

  describe("with guests", () => {
    // By name: two on Bob's live meetings, one moved from his cancelled meeting to
    // Alice's, one waiting, and the two on Alice's.
    let guestIds: Record<string, string>;

    const listFor = async (user: TestUser) =>
      await call(appRouter.guest.list, { eventId }, as(user));

    const answersFor = async (user: TestUser, guestId: string) =>
      await call(appRouter.guest.answers, { eventId, guestId }, as(user));

    beforeEach(async () => {
      const add = async (name: string) =>
        (
          await insertGuest(db, {
            eventId,
            name,
            email: `${name}@example.com`,
          })
        ).id;
      guestIds = {
        drafted: await add("drafted"),
        sent: await add("sent"),
        moved: await add("moved"),
        waiting: await add("waiting"),
        gina: gina.id,
        hal: hal.id,
      };
      const { drafted = "", moved = "", sent: sentTo = "" } = guestIds;
      const meetings = [
        { status: "draft", time: "01:00", guestId: drafted, host: bobMember },
        { status: "sent", time: "01:30", guestId: sentTo, host: bobMember },
        { status: "cancelled", time: "02:00", guestId: moved, host: bobMember },
        { status: "sent", time: "02:30", guestId: moved, host: aliceMember },
      ] as const;

      for (const { guestId, host, status, time } of meetings) {
        const startsAt = slot(time, DAY);
        // biome-ignore lint/performance/noAwaitInLoops: one connection, a few rows.
        await insertMeeting(db, {
          eventId,
          startsAt: startsAt.toISOString(),
          endsAt: new Date(startsAt.getTime() + 30 * 60_000).toISOString(),
          status,
          teamIds: [techId],
          hosts: [host],
          guestIds: [guestId],
        });
      }
    });

    it("lists for a host only the guests of meetings they host, and every guest for an organiser", async () => {
      const everyone = await listFor(alice);
      expect(everyone.map(({ id }) => id).toSorted()).toEqual(
        Object.values(guestIds).toSorted()
      );

      const theirs = await listFor(bob);

      expect(theirs).toEqual(
        everyone.filter(({ id }) =>
          [guestIds.drafted, guestIds.sent].includes(id)
        )
      );
    });

    it("shows a host the answers of those guests only, as if the others did not exist", async () => {
      const { id: itemId } = await addItem(db, alice, eventId, {
        label: "Year",
      });
      const read = [{ itemId, kind: "short_text", label: "Year", value: null }];
      const missing = await answersFor(bob, newId("gst")).catch(
        ({ code, message }) => ({ code, message })
      );
      const seenBy = async (user: TestUser) => {
        const seen: Record<string, unknown> = {};

        for (const [name, guestId] of Object.entries(guestIds)) {
          // biome-ignore lint/performance/noAwaitInLoops: one connection, a few reads.
          seen[name] = await answersFor(user, guestId).catch(
            ({ code, message }) => ({ code, message })
          );
        }

        return seen;
      };

      expect(missing).toMatchObject({ code: "NOT_FOUND" });
      expect(await seenBy(bob)).toEqual({
        drafted: read,
        sent: read,
        moved: missing,
        waiting: missing,
        gina: missing,
        hal: missing,
      });
      expect(await seenBy(alice)).toEqual(
        Object.fromEntries(Object.keys(guestIds).map((name) => [name, read]))
      );
    });
  });

  it("lets a host set only their own availability, and an organiser anyone's and any room's", async () => {
    const blocks = [
      { startsAt: slot("04:00", DAY), endsAt: slot("05:00", DAY) },
    ];
    const others = [{ memberId: aliceMember.id }, { roomId: room.id }];
    const set = async (
      user: TestUser,
      owner: { memberId: string } | { roomId: string }
    ) =>
      await call(
        appRouter.availabilityBlock.set,
        { eventId, owner, blocks },
        as(user)
      );
    const before = await everythingIn(client);

    for (const owner of others) {
      // biome-ignore lint/performance/noAwaitInLoops: one call at a time.
      await expect(set(bob, owner)).rejects.toMatchObject({
        code: "FORBIDDEN",
        message: "[event] Only organisers can do this",
      });
    }
    expect(await everythingIn(client)).toEqual(before);

    expect(await set(bob, { memberId: bobMember.id })).toMatchObject(blocks);
    for (const owner of others) {
      // biome-ignore lint/performance/noAwaitInLoops: one call at a time.
      expect(await set(alice, owner)).toMatchObject(blocks);
    }
  });
});
