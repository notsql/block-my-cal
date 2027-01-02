import type { Database } from "@bmc/db";
import { event } from "@bmc/db/schema/event";
import { eventMember } from "@bmc/db/schema/event-member";
import { call } from "@orpc/server";
import { beforeEach, describe, expect, it } from "vitest";

import { appRouter } from "../../src/router";
import type { TestUser } from "../helpers/db";
import { contextFor, createTestDb, refusing } from "../helpers/db";
import {
  DEADLINE_PASSED,
  interviewsAt,
  lastEmailedToken,
  meetingsOf,
  setLateChanges,
  setUpBookableEvent,
  slot,
} from "../helpers/guest";

// Far enough ahead that the slots stay in the future.
const DAY = "2099-01-11";
const START = slot("01:00", DAY);

// Records the keys it is asked about and refuses them all.
describe("guest booking controller", () => {
  let db: Database;
  let alice: TestUser;
  let eventId: string;
  let slug: string;
  let techId: string;

  const booking = () => ({
    slug,
    name: "Gina",
    email: " Gina@Example.com ",
    teamIds: [techId],
    times: interviewsAt(START),
  });

  const submitAnonymously = async (overrides = {}) =>
    await call(appRouter.guestBooking.submit, booking(), {
      context: contextFor(db, null, overrides),
    });

  const emailedToken = async () => await lastEmailedToken(db);

  beforeEach(async () => {
    db = await createTestDb();
    ({ alice, eventId, slug, techId } = await setUpBookableEvent(
      db,
      { startsOn: DAY, endsOn: "2099-01-12" },
      DAY
    ));
  });

  describe("submit", () => {
    it("books without a session, normalising the email", async () => {
      const booked = await submitAnonymously();

      expect(booked).toMatchObject({
        email: "gina@example.com",
        status: "drafted",
      });
    });

    it("returns the token of the link emailed, which opens the booking", async () => {
      const { token } = await submitAnonymously();

      expect(token).toBe(await emailedToken());
      const mine = await call(
        appRouter.guestBooking.getMine,
        { token },
        { context: contextFor(db, null) }
      );
      expect(mine).toMatchObject({
        email: "gina@example.com",
        times: interviewsAt(START),
      });
      expect(mine).not.toHaveProperty("token");
    });

    it("is limited by the caller's IP", async () => {
      const keys: string[] = [];

      await expect(
        submitAnonymously({
          submitLimits: {
            byIp: refusing(keys),
            byEmail: refusing([]),
          },
        })
      ).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
      expect(keys).toEqual(["203.0.113.7"]);
    });

    it("is limited by the email booked", async () => {
      const keys: string[] = [];

      await expect(
        submitAnonymously({
          submitLimits: {
            byIp: { limit: () => Promise.resolve({ success: true }) },
            byEmail: refusing(keys),
          },
        })
      ).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
      expect(keys).toEqual([`${slug}:gina@example.com`]);
    });

    it("books the All team for no teams", async () => {
      await db.update(eventMember).set({ allTeams: true });

      const booked = await submitAnonymously();
      const again = await call(
        appRouter.guestBooking.submit,
        {
          ...booking(),
          email: "hal@example.com",
          teamIds: [],
          times: interviewsAt(slot("01:30", DAY)),
        },
        { context: contextFor(db, null) }
      );

      expect(booked.status).toBe("drafted");
      expect(again).toMatchObject({ status: "drafted", teamIds: [] });
    });

    it.each([
      ["no times", { times: [] }],
      ["an empty name", { name: " " }],
      ["an invalid email", { email: "gina" }],
    ])("rejects %s", async (_case, change) => {
      await expect(
        call(
          appRouter.guestBooking.submit,
          { ...booking(), ...change },
          { context: contextFor(db, null) }
        )
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });
  });

  describe("by guest token", () => {
    it("shows the guest their booking", async () => {
      await submitAnonymously();

      const mine = await call(
        appRouter.guestBooking.getMine,
        { token: await emailedToken() },
        { context: contextFor(db, null) }
      );

      expect(mine).toMatchObject({ name: "Gina", status: "drafted" });
    });

    it("sends the event with the booking, so the page needs one call", async () => {
      await submitAnonymously();

      const mine = await call(
        appRouter.guestBooking.getMine,
        { token: await emailedToken() },
        { context: contextFor(db, null) }
      );

      expect(mine.event).toMatchObject({
        publicSlug: slug,
        teams: [{ id: techId, name: "Tech" }],
      });
    });

    it("lets the guest cancel", async () => {
      await submitAnonymously();

      const cancelled = await call(
        appRouter.guestBooking.cancel,
        { token: await emailedToken() },
        { context: contextFor(db, null) }
      );

      expect(cancelled.status).toBe("cancelled");
    });

    it("lets the guest accept their sent meeting", async () => {
      await submitAnonymously();
      const [drafted] = await meetingsOf(db, eventId);
      await call(
        appRouter.meeting.send,
        { eventId, meetingIds: [drafted?.id ?? ""] },
        { context: contextFor(db, alice) }
      );

      const accepted = await call(
        appRouter.guestBooking.accept,
        { token: await emailedToken() },
        { context: contextFor(db, null) }
      );

      expect(accepted.status).toBe("accepted");
    });

    describe("after the deadline, when booked guests can change their times", () => {
      const close = async () => {
        await db
          .update(event)
          .set({ bulkDeadline: new Date("2020-01-01T00:00:00Z") });
        await setLateChanges(db, true);
      };

      const changeSlots = async (token: string) =>
        await call(
          appRouter.guestBooking.changeSlots,
          { token, teamIds: [techId], times: interviewsAt(slot("02:00", DAY)) },
          { context: contextFor(db, null) }
        );

      it("changes a booked guest's, and takes no new booking", async () => {
        await submitAnonymously();
        const token = await emailedToken();
        await close();

        expect(await changeSlots(token)).toMatchObject({
          times: interviewsAt(slot("02:00", DAY)),
          status: "drafted",
        });
        await expect(
          call(
            appRouter.guestBooking.submit,
            { ...booking(), email: "hal@example.com" },
            { context: contextFor(db, null) }
          )
        ).rejects.toMatchObject(DEADLINE_PASSED);
        expect(await db.query.guest.findMany()).toHaveLength(1);
      });

      it("refuses an invited guest's first choices", async () => {
        await call(
          appRouter.guest.invite,
          { eventId, name: "Gina", email: "gina@example.com" },
          { context: contextFor(db, alice) }
        );
        const token = await emailedToken();
        await close();

        await expect(changeSlots(token)).rejects.toMatchObject(DEADLINE_PASSED);
        expect(await db.query.guest.findMany()).toMatchObject([
          { status: "invited", submittedAt: null },
        ]);
        expect(await meetingsOf(db, eventId)).toEqual([]);
      });
    });

    describe("changing times when invited by email only", () => {
      const inviteByEmail = async (): Promise<string> => {
        await call(
          appRouter.guest.invite,
          { eventId, email: "gina@example.com" },
          { context: contextFor(db, alice) }
        );

        return await emailedToken();
      };

      it("takes the guest's name, trimmed, with their times", async () => {
        const token = await inviteByEmail();

        const booked = await call(
          appRouter.guestBooking.changeSlots,
          {
            token,
            name: "  Gina  ",
            teamIds: [techId],
            times: interviewsAt(START),
          },
          { context: contextFor(db, null) }
        );

        expect(booked).toMatchObject({ name: "Gina", status: "drafted" });
      });

      it("refuses a blank name", async () => {
        const token = await inviteByEmail();

        await expect(
          call(
            appRouter.guestBooking.changeSlots,
            { token, name: " ", teamIds: [techId], times: interviewsAt(START) },
            { context: contextFor(db, null) }
          )
        ).rejects.toMatchObject({ code: "BAD_REQUEST" });
      });
    });

    it("refuses a token that matches no guest", async () => {
      await expect(
        call(
          appRouter.guestBooking.getMine,
          { token: "not-a-token" },
          { context: contextFor(db, null) }
        )
      ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
    });
  });
});
