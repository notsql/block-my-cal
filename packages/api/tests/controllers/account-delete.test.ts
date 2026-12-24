import type { Database } from "@bmc/db";
import { event } from "@bmc/db/schema/event";
import type { EventMember } from "@bmc/db/schema/event-member";
import { eventMember } from "@bmc/db/schema/event-member";
import type { Guest } from "@bmc/db/schema/guest";
import type { Meeting } from "@bmc/db/schema/meeting";
import type { PGlite } from "@electric-sql/pglite";
import { call } from "@orpc/server";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import type { Context } from "../../src/context";
import { appRouter } from "../../src/router";
import { insertPassword, signInByCode } from "../helpers/auth";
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
  insertEvent,
  insertGuest,
  insertMeeting,
  insertMember,
  insertRoom,
  signInAs,
} from "../helpers/db";
import { changeMemberAsLockIsTaken } from "../helpers/event-lock";
import {
  emailRecipients,
  meetingsOf,
  setUpBookableEvent,
} from "../helpers/guest";

// Far enough ahead that the slots stay in the future.
const DAY = "2099-01-11";
const DATES = { startsOn: DAY, endsOn: "2099-01-12" };
const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

const SIGN_IN_AGAIN = {
  code: "PRECONDITION_FAILED",
  message: "[account] Sign in again to do this",
};
const NOT_YOUR_ADDRESS = {
  code: "BAD_REQUEST",
  message: "[account] That isn't your email address",
};
const HAND_OVER_FIRST = {
  code: "CONFLICT",
  message: "[account] Hand over or delete the events only you organise first",
};

const messagesOf = (error: unknown): string[] =>
  error instanceof Error ? [error.message, ...messagesOf(error.cause)] : [];

// Bob deletes his account. He hosts Gina's sent meeting on the event Alice organises, and
// Alice is free to take his place.
describe("account.delete", () => {
  let client: PGlite;
  let db: Database;
  let alice: TestUser;
  let bob: TestUser;
  let aliceMember: EventMember;
  let bobMember: EventMember;
  let gina: Guest;
  let eventId: string;
  let techId: string;
  let booked: Meeting;

  const deleteAs = async (who: TestUser, context: Context, email = who.email) =>
    await call(appRouter.account.delete, { email }, { context });

  const deleteBob = async () => await deleteAs(bob, await signInAs(db, bob));

  const expectRefused = async (
    error: object,
    { context, email }: { context?: Context; email?: string } = {}
  ) => {
    const signedIn = context ?? (await signInAs(db, bob));
    const before = await everythingIn(client);

    await expect(deleteAs(bob, signedIn, email)).rejects.toMatchObject(error);

    expect(await everythingIn(client)).toEqual(before);
  };

  const makeOrganiser = async (memberId: string) => {
    await db
      .update(eventMember)
      .set({ role: "organiser" })
      .where(eq(eventMember.id, memberId));
  };

  const hostsOf = async (meetingId: string, at = eventId) =>
    (await meetingsOf(db, at))
      .find(({ id }) => id === meetingId)
      ?.meetingHosts.map(({ memberId }) => memberId);

  const jobsOf = async (kind: "excel.sync" | "sheet.sync") =>
    (await db.query.job.findMany({ where: { kind } })).map(
      ({ payload }) => payload
    );

  beforeEach(async () => {
    ({ client, db } = await createTestDbWithClient());
    const setUp = await setUpBookableEvent(
      db,
      { ...DATES, autoReassign: true },
      DAY
    );
    ({ alice, eventId, techId } = setUp);
    aliceMember = setUp.host;
    bob = await createUser(db, "bob");
    bobMember = await insertMember(db, {
      eventId,
      user: bob,
      role: "host",
      status: "active",
    });
    await addToTeams(db, bobMember.id, [techId]);
    await insertBlock(db, {
      eventId,
      memberId: bobMember.id,
      startsAt: `${DAY}T01:00:00Z`,
      endsAt: `${DAY}T03:00:00Z`,
    });
    gina = await insertGuest(db, { eventId, status: "sent" });
    booked = await insertMeeting(db, {
      eventId,
      startsAt: `${DAY}T01:00:00Z`,
      endsAt: `${DAY}T01:30:00Z`,
      status: "sent",
      teamIds: [techId],
      hosts: [bobMember],
      guestIds: [gina.id],
    });
  });

  describe("what goes", () => {
    it("deletes the person with their sessions, logins, password, connections and memberships", async () => {
      const left = await insertEvent(db, { name: "Left long ago" });
      await insertMember(db, {
        eventId: left.id,
        user: bob,
        role: "organiser",
        status: "removed",
      });
      const his = await insertAccount(db, {
        providerId: "google",
        scope: null,
        user: bob,
      });
      const hers = await insertAccount(db, {
        providerId: "google",
        scope: null,
        user: alice,
      });
      await insertPassword(db, bob.id, "correct-horse-battery");
      await insertConnection(db, {
        accountId: his.id,
        eventId,
        kind: "google-calendar",
      });
      await insertConnection(db, {
        accountId: hers.id,
        eventId,
        kind: "google-sheets",
      });
      await signInAs(db, alice);
      await signInAs(db, bob);

      expect(await deleteBob()).toBeUndefined();

      const [users, sessions, accounts, connections, members] =
        await Promise.all([
          db.query.user.findMany(),
          db.query.session.findMany(),
          db.query.account.findMany(),
          db.query.eventConnection.findMany(),
          db.query.eventMember.findMany(),
        ]);
      expect(users.map(({ id }) => id)).toEqual([alice.id]);
      expect(sessions.map(({ userId }) => userId)).toEqual([alice.id]);
      expect(accounts.map(({ id }) => id)).toEqual([hers.id]);
      expect(connections.map(({ accountId }) => accountId)).toEqual([hers.id]);
      expect(members.map(({ id }) => id)).toEqual([aliceMember.id]);
    });

    it("keeps the events' guests, rooms, teams, meetings and other members", async () => {
      await insertRoom(db, eventId, "Room A");
      const context = await signInAs(db, bob);
      const before = await everythingIn(client);

      await deleteAs(bob, context);

      const after = await everythingIn(client);
      for (const table of [
        "event",
        "guest",
        "room",
        "team",
        "meeting_guest",
        "meeting_team",
      ]) {
        expect(after[table]).toEqual(before[table]);
      }
      expect(after.meeting).toHaveLength(1);
      expect(
        await db.query.eventMember.findFirst({ where: { id: aliceMember.id } })
      ).toEqual(aliceMember);
    });

    it("keeps meetings the person sent as sent, and ones already over", async () => {
      const sentAt = new Date("2026-01-01T00:00:00Z");
      const over = await insertMeeting(db, {
        eventId,
        startsAt: "2020-01-11T01:00:00Z",
        endsAt: "2020-01-11T01:30:00Z",
        status: "sent",
        sentAt,
        sentBy: bob.id,
        teamIds: [techId],
        hosts: [bobMember, aliceMember],
      });

      await deleteBob();

      expect(
        await db.query.meeting.findFirst({ where: { id: over.id } })
      ).toMatchObject({
        status: "sent",
        sentAt,
        sentBy: null,
        needsAttention: false,
      });
      expect(await hostsOf(over.id)).toEqual([aliceMember.id]);
    });

    it("lets the address sign up again, with a new and empty account", async () => {
      await deleteBob();

      await signInByCode(db, { email: bob.email, name: "Bob" });

      const again = await db.query.user.findFirst({
        where: { email: bob.email },
      });
      if (!again) {
        throw new Error("Bob could not sign up again");
      }
      expect(again.id).not.toBe(bob.id);
      const context = await signInAs(db, again);
      expect(await call(appRouter.event.list, undefined, { context })).toEqual(
        []
      );
      expect(
        await call(appRouter.account.logins, undefined, { context })
      ).toEqual({ recentSignIn: true, logins: [] });
    });
  });

  describe("the events left behind", () => {
    it("refills a hosted meeting and tells the guest and the new host, with replies to an organiser", async () => {
      await deleteBob();

      expect(await hostsOf(booked.id)).toEqual([aliceMember.id]);
      expect(
        await db.query.meeting.findFirst({ where: { id: booked.id } })
      ).toMatchObject({ status: "sent", needsAttention: false });
      expect(await emailRecipients(db)).toEqual([
        { guestId: gina.id, replyToId: aliceMember.id },
        { memberId: aliceMember.id, replyToId: aliceMember.id },
      ]);
    });

    it("sends replies to the organiser who stays when the person organised it too", async () => {
      await makeOrganiser(bobMember.id);

      await deleteBob();

      expect(
        (await emailRecipients(db)).map(({ replyToId }) => replyToId)
      ).toEqual([aliceMember.id, aliceMember.id]);
    });

    it("flags a meeting nobody else can take, telling nobody", async () => {
      const late = await insertMeeting(db, {
        eventId,
        startsAt: `${DAY}T09:00:00Z`,
        endsAt: `${DAY}T09:30:00Z`,
        teamIds: [techId],
        hosts: [bobMember],
      });

      await deleteBob();

      const [first, second] = await meetingsOf(db, eventId);
      expect(first).toMatchObject({ id: booked.id, needsAttention: false });
      expect(second).toMatchObject({
        id: late.id,
        meetingHosts: [],
        needsAttention: true,
      });
      expect(await emailRecipients(db)).toHaveLength(2);
    });

    it("handles every event by its own settings", async () => {
      const other = await insertEvent(db, { ...DATES, autoReassign: false });
      const [bobThere] = await Promise.all([
        insertMember(db, {
          eventId: other.id,
          user: bob,
          role: "host",
          status: "active",
        }),
        insertMember(db, {
          eventId: other.id,
          user: alice,
          role: "organiser",
          status: "active",
        }),
      ]);
      const unfilled = await insertMeeting(db, {
        eventId: other.id,
        startsAt: `${DAY}T05:00:00Z`,
        endsAt: `${DAY}T05:30:00Z`,
        hosts: [bobThere],
      });

      await deleteBob();

      expect(await hostsOf(booked.id)).toEqual([aliceMember.id]);
      expect(await meetingsOf(db, other.id)).toMatchObject([
        { id: unfilled.id, meetingHosts: [], needsAttention: true },
      ]);
    });

    it("syncs each linked sheet and workbook once", async () => {
      const [other, unlinked] = [
        await insertEvent(db),
        await insertEvent(db, { name: "No sheet" }),
      ];
      await Promise.all(
        [other.id, unlinked.id].flatMap((id) => [
          insertMember(db, {
            eventId: id,
            user: bob,
            role: "host",
            status: "active",
          }),
          insertMember(db, {
            eventId: id,
            user: alice,
            role: "organiser",
            status: "active",
          }),
        ])
      );
      const google = await insertAccount(db, {
        providerId: "google",
        scope: null,
        user: alice,
      });
      const microsoft = await insertAccount(db, {
        providerId: "microsoft",
        scope: null,
        user: alice,
      });
      await insertConnection(db, {
        accountId: google.id,
        eventId,
        kind: "google-sheets",
      });
      await insertConnection(db, {
        accountId: microsoft.id,
        eventId: other.id,
        kind: "microsoft-excel",
      });

      await deleteBob();

      expect(await jobsOf("sheet.sync")).toEqual([{ eventId }]);
      expect(await jobsOf("excel.sync")).toEqual([{ eventId: other.id }]);
    });
  });

  describe("the address typed to confirm", () => {
    it("matches whatever its case and the spaces around it", async () => {
      await deleteAs(bob, await signInAs(db, bob), "  BOB@Example.com ");

      expect(
        await db.query.user.findFirst({ where: { id: bob.id } })
      ).toBeUndefined();
    });

    it.each(["alice@example.com", "bob@example.co", "bob", ""])(
      "refuses '%s', changing nothing",
      async (email) => {
        await expectRefused(NOT_YOUR_ADDRESS, { email });
      }
    );
  });

  describe("a sign-in that is not recent", () => {
    it.each<[string, () => Promise<Context>]>([
      [
        "24 hours old",
        () => signInAs(db, bob, new Date(Date.now() - DAY_MS - MINUTE_MS)),
      ],
      ["gone from the database", () => Promise.resolve(contextFor(db, bob))],
      [
        "old, with a new one elsewhere",
        async () => {
          await signInAs(db, bob);

          return await signInAs(db, bob, new Date(Date.now() - 2 * DAY_MS));
        },
      ],
    ])("is refused when %s, changing nothing", async (_case, signIn) => {
      await expectRefused(SIGN_IN_AGAIN, { context: await signIn() });
    });
  });

  describe("events only the person organises", () => {
    it.each(["draft", "open", "closed"] as const)(
      "refuse the deletion while %s, changing nothing",
      async (status) => {
        const his = await insertEvent(db, { status });
        await insertMember(db, {
          eventId: his.id,
          user: bob,
          role: "organiser",
          status: "active",
        });
        await insertMember(db, {
          eventId: his.id,
          user: alice,
          role: "organiser",
          status: "invited",
        });

        await expectRefused(HAND_OVER_FIRST);
      }
    );

    it("no longer refuse it once they are deleted", async () => {
      const his = await insertEvent(db);
      await insertMember(db, {
        eventId: his.id,
        user: bob,
        role: "organiser",
        status: "active",
      });
      await expectRefused(HAND_OVER_FIRST);

      await db.delete(event).where(eq(event.id, his.id));
      await deleteBob();

      expect(
        await db.query.user.findFirst({ where: { id: bob.id } })
      ).toBeUndefined();
    });

    it("count one whose other organiser leaves while the event lock is awaited", async () => {
      await makeOrganiser(bobMember.id);
      const context = await signInAs(db, bob);
      const before = await everythingIn(client);
      changeMemberAsLockIsTaken(client, eventId, {
        memberId: aliceMember.id,
        set: "status = 'removed'",
      });

      await expect(deleteAs(bob, context)).rejects.toMatchObject(
        HAND_OVER_FIRST
      );

      expect(await everythingIn(client)).toEqual(before);
    });

    it("keep one organiser when both delete their accounts at once", async () => {
      await makeOrganiser(bobMember.id);
      const both = [
        { who: alice, context: await signInAs(db, alice) },
        { who: bob, context: await signInAs(db, bob) },
      ];

      const results = await Promise.allSettled(
        both.map(({ context, who }) => deleteAs(who, context))
      );

      expect(results.map(({ status }) => status).toSorted()).toEqual([
        "fulfilled",
        "rejected",
      ]);
      expect(results.find(({ status }) => status === "rejected")).toMatchObject(
        { reason: HAND_OVER_FIRST }
      );
      expect(
        await db.query.eventMember.findMany({
          where: { eventId, role: "organiser", status: "active" },
        })
      ).toHaveLength(1);
      expect(await db.query.user.findMany()).toHaveLength(1);
    });
  });

  it("undoes everything when the person cannot be deleted in the end", async () => {
    await client.exec(`
      create function refuse_user_delete() returns trigger language plpgsql as
        $$ begin raise exception 'The user stays'; end $$;
      create trigger refuse_user_delete before delete on "user"
        for each row execute function refuse_user_delete();`);
    const context = await signInAs(db, bob);
    const before = await everythingIn(client);

    const error = await deleteAs(bob, context).then(
      () => undefined,
      (reason: unknown) => reason
    );

    expect(messagesOf(error)).toContain("The user stays");
    expect(await everythingIn(client)).toEqual(before);
  });
});
