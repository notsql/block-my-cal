import type { Database } from "@bmc/db";
import { availabilityBlock } from "@bmc/db/schema/availability-block";
import type { EventMember } from "@bmc/db/schema/event-member";
import type { Guest } from "@bmc/db/schema/guest";
import { guest } from "@bmc/db/schema/guest";
import { meeting } from "@bmc/db/schema/meeting";
import { call } from "@orpc/server";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import type { Context } from "../../src/context";
import { appRouter } from "../../src/router";
import {
  addToTeams,
  contextFor,
  createTestDb,
  createUser,
  eventSettings,
  insertBlock,
  insertGuest,
  insertMeeting,
  insertMember,
  insertTeam,
} from "../helpers/db";
import {
  emailRecipients,
  meetingsOf,
  setUpBookableEvent,
  slot,
} from "../helpers/guest";

// Far enough ahead that the slots stay in the future.
const DAY = "2099-01-11";
const DATES = { startsOn: DAY, endsOn: "2099-01-12" };

// Bob acts on an event Alice has organised for longer. Alice is on the panel of Gina's sent
// meeting; Carol is free to take her place.
describe("who replies go to", () => {
  let db: Database;
  let context: { context: Context };
  let eventId: string;
  let meetingId: string;
  let techId: string;
  let aliceHost: EventMember;
  let bobMember: EventMember;
  let carolHost: EventMember;
  let gina: Guest;

  beforeEach(async () => {
    db = await createTestDb();
    ({
      eventId,
      techId,
      host: aliceHost,
    } = await setUpBookableEvent(db, { ...DATES, autoReassign: true }, DAY));
    const bob = await createUser(db, "bob");
    bobMember = await insertMember(db, {
      eventId,
      user: bob,
      role: "organiser",
      status: "active",
    });
    // On a team of his own, so that he takes nobody's place.
    await addToTeams(db, bobMember.id, [
      (await insertTeam(db, eventId, "Design")).id,
    ]);
    carolHost = await insertMember(db, {
      eventId,
      user: await createUser(db, "carol"),
      role: "host",
      status: "active",
    });
    await addToTeams(db, carolHost.id, [techId]);
    await insertBlock(db, {
      eventId,
      memberId: carolHost.id,
      startsAt: `${DAY}T01:00:00Z`,
      endsAt: `${DAY}T03:00:00Z`,
    });
    gina = await insertGuest(db, { eventId, status: "sent" });
    meetingId = (
      await insertMeeting(db, {
        eventId,
        startsAt: `${DAY}T01:00:00Z`,
        endsAt: `${DAY}T01:30:00Z`,
        status: "sent",
        teamIds: [techId],
        hosts: [aliceHost],
        guestIds: [gina.id],
      })
    ).id;
    context = { context: contextFor(db, bob) };
  });

  const toGina = () => ({ guestId: gina.id });
  const toAlice = () => ({ memberId: aliceHost.id });
  const toCarol = () => ({ memberId: carolHost.id });

  it.each<{
    act: () => Promise<unknown>;
    name: string;
    told: () => object[];
  }>([
    {
      name: "meeting.send",
      act: async () => {
        await db.update(meeting).set({ status: "draft" });
        await call(
          appRouter.meeting.send,
          { eventId, meetingIds: [meetingId] },
          context
        );
      },
      told: () => [toGina(), toAlice()],
    },
    {
      name: "meeting.cancel",
      act: async () =>
        await call(appRouter.meeting.cancel, { eventId, meetingId }, context),
      told: () => [toGina(), toAlice()],
    },
    {
      name: "meeting.release",
      act: async () =>
        await call(
          appRouter.meeting.release,
          { eventId, meetingId, guestId: gina.id },
          context
        ),
      told: () => [toAlice(), toGina()],
    },
    {
      name: "meeting.scheduleAll",
      act: async () => {
        // Waiting with no times chosen, so no meeting can be made for her.
        await db.delete(meeting);
        await db.update(guest).set({ status: "submitted" });
        await call(appRouter.meeting.scheduleAll, { eventId }, context);
      },
      told: () => [toGina()],
    },
    {
      name: "meeting.scheduleGuests",
      act: async () => {
        // Waiting with no times chosen, so no meeting can be made for her.
        await db.delete(meeting);
        await db.update(guest).set({ status: "submitted" });
        await call(
          appRouter.meeting.scheduleGuests,
          { eventId, guestIds: [gina.id] },
          context
        );
      },
      told: () => [toGina()],
    },
    {
      name: "meetingEdit.swapHost",
      act: async () =>
        await call(
          appRouter.meetingEdit.swapHost,
          {
            eventId,
            meetingId,
            fromMemberId: aliceHost.id,
            toMemberId: carolHost.id,
          },
          context
        ),
      told: () => [toGina(), toCarol(), toAlice()],
    },
    {
      name: "meetingEdit.clearHost",
      act: async () =>
        await call(
          appRouter.meetingEdit.clearHost,
          { eventId, meetingId, memberId: aliceHost.id },
          context
        ),
      told: () => [toGina(), toAlice()],
    },
    {
      name: "meetingEdit.move",
      act: async () =>
        await call(
          appRouter.meetingEdit.move,
          { eventId, meetingId, startsAt: slot("02:00", DAY), roomId: null },
          context
        ),
      told: () => [toGina(), toAlice()],
    },
    {
      name: "meetingEdit.reassign",
      act: async () => {
        // Alice can no longer make it, so Carol takes her place.
        await db
          .delete(availabilityBlock)
          .where(eq(availabilityBlock.memberId, aliceHost.id));
        await call(
          appRouter.meetingEdit.reassign,
          { eventId, meetingId },
          context
        );
      },
      told: () => [toGina(), toCarol(), toAlice()],
    },
    {
      name: "availabilityBlock.set",
      act: async () =>
        await call(
          appRouter.availabilityBlock.set,
          { eventId, owner: { memberId: aliceHost.id }, blocks: [] },
          context
        ),
      told: () => [toGina(), toCarol(), toAlice()],
    },
    {
      name: "eventMember.setTeams",
      act: async () => {
        const other = await insertTeam(db, eventId, "Sales");
        await call(
          appRouter.eventMember.setTeams,
          {
            eventId,
            memberId: aliceHost.id,
            teamIds: [other.id],
            allTeams: false,
          },
          context
        );
      },
      told: () => [toGina(), toCarol(), toAlice()],
    },
    {
      name: "eventMember.remove",
      act: async () =>
        await call(
          appRouter.eventMember.remove,
          { eventId, memberId: aliceHost.id },
          context
        ),
      // Nobody emails the member taken off the event.
      told: () => [toGina(), toCarol()],
    },
    {
      name: "event.update",
      act: async () =>
        await call(
          appRouter.event.update,
          {
            ...eventSettings,
            ...DATES,
            eventId,
            autoReassign: true,
            hostsPerTeam: 2,
          },
          context
        ),
      told: () => [toGina(), toCarol()],
    },
  ])("$name sends replies to the caller, by ID", async ({ act, told }) => {
    await act();

    expect(await emailRecipients(db)).toEqual(
      told().map((who) => ({ ...who, replyToId: bobMember.id }))
    );
  });

  it("guest.invite sends replies to the caller, by ID", async () => {
    const invited = await call(
      appRouter.guest.invite,
      { eventId, name: "Hal", email: "hal@example.com" },
      context
    );

    expect(await emailRecipients(db)).toEqual([
      { guestId: invited.id, replyToId: bobMember.id },
    ]);
  });

  it("eventMember.invite and resendInvite send replies to the caller, by ID", async () => {
    const invited = await call(
      appRouter.eventMember.invite,
      { eventId, email: "dave@example.com", role: "host" },
      context
    );
    await call(
      appRouter.eventMember.resendInvite,
      { eventId, memberId: invited.id },
      context
    );

    expect(await emailRecipients(db)).toEqual([
      { memberId: invited.id, replyToId: bobMember.id },
      { memberId: invited.id, replyToId: bobMember.id },
    ]);
  });

  it("guest.remove tells the panel by ID and the guest by address, with replies to the caller", async () => {
    await call(appRouter.guest.remove, { eventId, guestId: gina.id }, context);

    expect(await emailRecipients(db)).toEqual([
      { ...toAlice(), replyToId: bobMember.id },
      { to: gina.email, replyTo: bobMember.email },
    ]);
  });

  it("event.delete tells everybody by address, with replies to the caller", async () => {
    await call(appRouter.event.delete, { eventId }, context);

    expect(await emailRecipients(db)).toEqual([
      { to: gina.email, replyTo: bobMember.email },
      { to: aliceHost.email, replyTo: bobMember.email },
    ]);
    expect(await meetingsOf(db, eventId)).toEqual([]);
  });
});
