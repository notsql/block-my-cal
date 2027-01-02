import type { Database } from "@bmc/db";
import { newId } from "@bmc/db/lib/id";
import type { NewEvent } from "@bmc/db/schema/event";
import { event } from "@bmc/db/schema/event";
import type { EventMember } from "@bmc/db/schema/event-member";
import type { Guest } from "@bmc/db/schema/guest";
import { guest as guestTable } from "@bmc/db/schema/guest";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { hashToken } from "../../src/lib/token";
import {
  listOfferedTimes,
  placeChoices,
  scheduleWaitingGuests,
} from "../../src/services/guest-slot.service";
import type { TestUser } from "../helpers/db";
import {
  addToTeams,
  createTestDb,
  insertBlock,
  insertEvent,
  insertGuest,
  insertMeeting,
  insertTeam,
  WEB_URL,
} from "../helpers/db";
import {
  DEADLINE_PASSED,
  emailRecipients,
  emailsSent,
  interviewsAt,
  lastEmailedGuest,
  lastEmailedToken,
  meetingsOf,
  NOW,
  PAST_DAY,
  setChangeScope,
  setLateChanges,
  setUpBookableEvent,
  slot,
  span,
  submitAs,
  TOKEN_IN_LINK,
} from "../helpers/guest";

type Request = Parameters<typeof listOfferedTimes>[1];

// The times somebody is free, and those the event is open when nobody is.
const listFree = async (db: Database, request: Request) => {
  const { isNoneFree, times } = await listOfferedTimes(db, request);

  return isNoneFree ? [] : times;
};

const listOpenTimes = async (db: Database, request: Request) => {
  const { isNoneFree, times } = await listOfferedTimes(db, request);

  return isNoneFree ? times : [];
};

describe("guest slot service", () => {
  let db: Database;
  let alice: TestUser;
  let eventId: string;
  let host: EventMember;
  let slug: string;
  let techId: string;

  const setUp = async (values: Partial<NewEvent> = {}, freeDay?: string) => {
    ({ alice, eventId, slug, techId, host } = await setUpBookableEvent(
      db,
      values,
      freeDay
    ));
  };

  beforeEach(async () => {
    db = await createTestDb();
  });

  describe("the times somebody is free", () => {
    beforeEach(async () => {
      await setUp();
    });

    it("lists the times a guest choosing these teams could book", async () => {
      expect(await listFree(db, { slug, teamIds: [techId], now: NOW })).toEqual(
        interviewsAt(slot("01:00"), slot("01:30"), slot("02:00"), slot("02:30"))
      );
    });

    it("leaves out times that have started", async () => {
      expect(
        await listFree(db, {
          slug,
          teamIds: [techId],
          now: slot("01:45"),
        })
      ).toEqual([span("01:45", "03:00")]);
    });

    it("refuses a team from another event", async () => {
      const otherEvent = await insertEvent(db);
      const other = await insertTeam(db, otherEvent.id, "Other");

      await expect(
        listFree(db, { slug, teamIds: [other.id], now: NOW })
      ).rejects.toMatchObject({
        code: "NOT_FOUND",
        message: "[guestSlot] Team not found",
      });
    });

    it("refuses more teams than the event allows", async () => {
      await db.update(event).set({ maxTeams: 1 });
      const design = await insertTeam(db, eventId, "Design");

      await expect(
        listFree(db, { slug, teamIds: [techId, design.id], now: NOW })
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });

    it("hides an event that is not open", async () => {
      await db.update(event).set({ status: "draft" });

      await expect(
        listFree(db, { slug, teamIds: [techId], now: NOW })
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });

  describe("the times offered on an event with working hours", () => {
    const list = async (now = NOW) =>
      await listFree(db, { slug, teamIds: [techId], now });

    const freeOn = async (day: string, from: string, to: string) => {
      await insertBlock(db, {
        eventId,
        memberId: host.id,
        startsAt: `${day}T${from}:00Z`,
        endsAt: `${day}T${to}:00Z`,
      });
    };

    // 09:30 and 10:45 in Singapore are 01:30Z and 02:45Z.
    it("lists only interviews that start and finish within them", async () => {
      await setUp({
        startsOn: "2027-01-11",
        endsOn: "2027-01-11",
        startTime: "09:30",
        endTime: "10:45",
      });

      expect(await list()).toEqual([span("01:30", "02:45")]);
    });

    it("limits every day to them, and offers nothing before the first or after the last", async () => {
      await setUp({
        startsOn: "2027-01-11",
        endsOn: "2027-01-12",
        startTime: "09:30",
        endTime: "10:30",
      });
      await freeOn("2027-01-10", "01:00", "03:00");
      await freeOn("2027-01-12", "01:00", "03:00");
      await freeOn("2027-01-13", "01:00", "03:00");

      expect(await list()).toEqual(
        interviewsAt(
          slot("01:30"),
          slot("02:00"),
          slot("01:30", "2027-01-12"),
          slot("02:00", "2027-01-12")
        )
      );
    });

    it("opens at the start time each day when only that is set", async () => {
      await setUp({ endsOn: null, startTime: "10:00" });
      await freeOn("2027-01-12", "01:00", "03:00");

      expect(await list()).toEqual(
        interviewsAt(
          slot("02:00"),
          slot("02:30"),
          slot("02:00", "2027-01-12"),
          slot("02:30", "2027-01-12")
        )
      );
    });

    it("offers nothing running into the next day when only an end time is set", async () => {
      await setUp({ endsOn: null, endTime: "09:30" });
      // 23:00 to 01:00 in Singapore.
      await freeOn("2027-01-11", "15:00", "17:00");

      expect(await list()).toEqual(
        interviewsAt(slot("01:00"), slot("16:00"), slot("16:30"))
      );
    });

    it("keeps to the same local hours across a clock change", async () => {
      const before = "2027-03-27";
      const after = "2027-03-28";
      await setUp({
        timeZone: "Europe/London",
        startsOn: before,
        endsOn: after,
        startTime: "09:00",
        endTime: "10:00",
      });
      await freeOn(before, "07:00", "11:00");
      await freeOn(after, "07:00", "11:00");

      // London is on UTC until 28 March, then an hour ahead of it.
      expect(await list(slot("00:00", "2027-03-26"))).toEqual(
        interviewsAt(
          slot("09:00", before),
          slot("09:30", before),
          slot("08:00", after),
          slot("08:30", after)
        )
      );
    });

    it("offers no group meeting an organiser put outside it", async () => {
      await setUp({ groupCap: 2, startTime: "10:00" });
      await insertMeeting(db, {
        eventId,
        startsAt: "2027-01-11T01:00:00Z",
        endsAt: "2027-01-11T01:30:00Z",
        hosts: [host],
        teamIds: [techId],
      });

      expect(await list()).toEqual(interviewsAt(slot("02:00"), slot("02:30")));
    });
  });

  describe("the times offered while nobody is free", () => {
    const listOpen = async (now = NOW, teamIds = [techId]) =>
      await listOpenTimes(db, { slug, teamIds, now });

    it("lists nothing while the teams have any free time", async () => {
      await setUp();
      const design = await insertTeam(db, eventId, "Design");

      expect(await listOpen()).toEqual([]);
      // Nobody is on Design.
      expect(await listOpen(NOW, [design.id])).not.toEqual([]);
    });

    it("lists the working hours of each day in the event's own zone, across a clock change", async () => {
      const before = "2027-03-27";
      const after = "2027-03-28";
      await setUp(
        {
          timeZone: "Europe/London",
          startsOn: before,
          endsOn: after,
          startTime: "09:00",
          endTime: "10:15",
        },
        PAST_DAY
      );

      // London is on UTC until 28 March, then an hour ahead of it.
      expect(await listOpen()).toEqual([
        span("09:00", "10:15", before),
        span("08:00", "09:15", after),
      ]);
    });

    it("lists the whole of the event's days without working hours, from now until it is over", async () => {
      await setUp({ startsOn: "2027-01-11", endsOn: "2027-01-11" }, PAST_DAY);

      const all = await listOpen();

      // 11 January in Singapore runs from 16:00Z the day before.
      expect(all).toEqual([
        { startsAt: slot("16:00", "2027-01-10"), endsAt: slot("16:00") },
      ]);
      expect(await listOpen(slot("14:45"))).toEqual([span("14:45", "16:00")]);
      expect(await listOpen(slot("16:00"))).toEqual([]);
    });

    it.each([
      {
        from: "the first day of an event yet to start",
        now: NOW,
        first: "2027-01-11",
        last: "2027-01-24",
        days: 14,
      },
      {
        // 01:00 on 20 January in Singapore.
        from: "today in the event's zone once it has started",
        now: slot("17:00", "2027-01-19"),
        first: "2027-01-20",
        last: "2027-02-02",
        days: 14,
      },
      {
        from: "today even when its times have passed",
        now: slot("01:15", "2027-01-20"),
        first: "2027-01-21",
        last: "2027-02-02",
        days: 13,
      },
    ])(
      "stops after 14 days without an end date, counting from $from",
      async ({ now, first, last, days }) => {
        await setUp(
          { endsOn: null, startTime: "09:00", endTime: "09:30" },
          PAST_DAY
        );

        const open = await listOpen(now);

        expect(open).toHaveLength(days);
        expect(open[0]).toEqual(span("01:00", "01:30", first));
        expect(open.at(-1)).toEqual(span("01:00", "01:30", last));
      }
    );

    it("refuses what it refuses when somebody is", async () => {
      const deadline = new Date("2027-01-10T12:00:00Z");
      await setUp({ bulkDeadline: deadline, maxTeams: 1 }, PAST_DAY);
      const design = await insertTeam(db, eventId, "Design");

      await expect(listOpen(deadline)).rejects.toMatchObject(DEADLINE_PASSED);
      await expect(listOpen(NOW, [techId, design.id])).rejects.toMatchObject({
        code: "BAD_REQUEST",
      });
      await expect(listOpen(NOW, [newId("team")])).rejects.toMatchObject({
        code: "NOT_FOUND",
        message: "[guestSlot] Team not found",
      });
      await db.update(event).set({ status: "draft" });
      await expect(listOpen()).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });

  describe("the times for a guest who has a draft meeting", () => {
    const list = async (token?: string, teamIds = [techId]) =>
      await listFree(db, { slug, teamIds, now: NOW, token });
    const listOpen = async (token?: string, teamIds = [techId]) =>
      await listOpenTimes(db, { slug, teamIds, now: NOW, token });

    const book = async (email: string) => {
      await submitAs(db, {
        slug,
        email,
        teamIds: [techId],
        times: interviewsAt(slot("01:00")),
      });

      return await lastEmailedToken(db);
    };

    // One slot in the whole event, 01:00Z, when the host is free.
    const setUpOneSlot = async (values: Partial<NewEvent> = {}) => {
      await setUp({
        startsOn: "2027-01-11",
        endsOn: "2027-01-11",
        startTime: "09:00",
        endTime: "09:30",
        ...values,
      });
    };

    it("count the time they hold as free, for their own link only", async () => {
      await setUpOneSlot();
      const token = await book("gina@example.com");

      expect(await list(token)).toEqual(interviewsAt(slot("01:00")));
      expect(await listOpen(token)).toEqual([]);
      for (const other of [undefined, "tok_unknown"]) {
        // biome-ignore lint/performance/noAwaitInLoops: one link after another.
        expect(await list(other)).toEqual([]);
        expect(await listOpen(other)).toEqual(interviewsAt(slot("01:00")));
      }
      // Looking does not take them out of it.
      expect(await meetingsOf(db, eventId)).toMatchObject([
        { startsAt: slot("01:00"), meetingGuests: [{}] },
      ]);
    });

    it("keep the host busy with a group meeting others are still in", async () => {
      await setUpOneSlot({ groupCap: 2 });
      const design = await insertTeam(db, eventId, "Design");
      await addToTeams(db, host.id, [design.id]);
      const token = await book("gina@example.com");
      await book("hal@example.com");

      // Their seat is free again, but the host cannot also meet them for Design.
      expect(await list(token)).toEqual(interviewsAt(slot("01:00")));
      expect(await list(token, [design.id])).toEqual([]);
      expect(await listOpen(token, [design.id])).toEqual(
        interviewsAt(slot("01:00"))
      );
    });
  });

  describe.each(["immediate", "bulk"] as const)(
    "the times offered around the deadline in %s mode",
    (mode) => {
      const DEADLINE = new Date("2027-01-10T12:00:00Z");
      const BEFORE = new Date("2027-01-10T11:59:59Z");
      const TOKEN = "tok_from_the_email";
      const FREE = [span("01:00", "03:00")];

      const list = async (now: Date, token?: string) =>
        await listFree(db, { slug, teamIds: [techId], now, token });

      const insertWithToken = async (
        status: Guest["status"],
        guestEventId = eventId
      ) =>
        await insertGuest(db, {
          eventId: guestEventId,
          status,
          tokenHash: await hashToken(TOKEN),
        });

      beforeEach(async () => {
        await setUp({ mode, bulkDeadline: DEADLINE });
      });

      it("lists until the deadline is reached, then refuses", async () => {
        expect(await list(BEFORE)).toEqual(FREE);
        await expect(list(DEADLINE)).rejects.toMatchObject(DEADLINE_PASSED);

        await db.update(event).set({ bulkDeadline: null });
        expect(await list(DEADLINE)).toEqual(FREE);
      });

      it("refuses a booked guest's link after it when changes are not allowed", async () => {
        await insertWithToken("submitted");

        expect(await list(BEFORE, TOKEN)).toEqual(FREE);
        await expect(list(DEADLINE, TOKEN)).rejects.toMatchObject(
          DEADLINE_PASSED
        );
      });

      describe("when booked guests can change their times after it", () => {
        beforeEach(async () => {
          await setLateChanges(db, true);
        });

        it.each(["submitted", "drafted", "unassigned"] as const)(
          "lists for the link of a guest who is %s",
          async (status) => {
            await insertWithToken(status);

            expect(await list(DEADLINE, TOKEN)).toEqual(FREE);
          }
        );

        it.each(["invited", "sent", "accepted", "cancelled"] as const)(
          "refuses the link of a guest who is %s",
          async (status) => {
            await insertWithToken(status);

            await expect(list(DEADLINE, TOKEN)).rejects.toMatchObject(
              DEADLINE_PASSED
            );
          }
        );

        it("refuses without a link, even if somebody has booked", async () => {
          await insertWithToken("submitted");

          await expect(list(DEADLINE)).rejects.toMatchObject(DEADLINE_PASSED);
        });

        it("refuses an unknown link, which makes no difference before it", async () => {
          await insertWithToken("submitted");

          expect(await list(BEFORE, "tok_unknown")).toEqual(FREE);
          for (const token of ["tok_unknown", ""]) {
            // biome-ignore lint/performance/noAwaitInLoops: one link after another.
            await expect(list(DEADLINE, token)).rejects.toMatchObject(
              DEADLINE_PASSED
            );
          }
        });

        it("refuses the link of a guest of another event", async () => {
          const other = await insertEvent(db, { status: "open" });
          await setLateChanges(db, true);
          await insertWithToken("submitted", other.id);

          expect(await list(BEFORE, TOKEN)).toEqual(FREE);
          await expect(list(DEADLINE, TOKEN)).rejects.toMatchObject(
            DEADLINE_PASSED
          );
        });

        it.each([
          ["draft", { code: "NOT_FOUND" }],
          [
            "closed",
            {
              code: "BAD_REQUEST",
              message: "[guestSlot] This event is not taking bookings",
            },
          ],
        ] as const)(
          "refuses a booked guest's link as before when the event is %s",
          async (status, refused) => {
            await insertWithToken("submitted");
            await db.update(event).set({ status });

            await expect(list(DEADLINE, TOKEN)).rejects.toMatchObject(refused);
          }
        );
      });
    }
  );

  describe("placeChoices", () => {
    beforeEach(async () => {
      await setUp();
    });

    it("checks the event under the lock, refusing one closed since the caller read it", async () => {
      const guest = await insertGuest(db, { eventId });
      await db.update(event).set({ status: "closed" });

      await expect(
        db.transaction(
          async (tx) =>
            await placeChoices(tx, eventId, guest.id, {
              teamIds: [techId],
              times: interviewsAt(slot("01:00")),
              now: NOW,
            })
        )
      ).rejects.toMatchObject({
        code: "BAD_REQUEST",
        message: "[guestSlot] This event is not taking bookings",
      });
    });

    it("checks the teams under the lock, refusing more than the event now allows", async () => {
      const guest = await insertGuest(db, { eventId });
      const design = await insertTeam(db, eventId, "Design");
      await db.update(event).set({ maxTeams: 1 });

      await expect(
        db.transaction(
          async (tx) =>
            await placeChoices(tx, eventId, guest.id, {
              teamIds: [techId, design.id],
              times: interviewsAt(slot("01:00")),
              now: NOW,
            })
        )
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });
  });

  describe("scheduleWaitingGuests", () => {
    const submit = async (email: string, starts: Date[]) => {
      await submitAs(db, {
        slug,
        email,
        teamIds: [techId],
        times: interviewsAt(...starts),
      });

      const found = await db.query.guest.findFirst({ where: { email } });

      if (!found) {
        throw new Error("Guest was not created");
      }

      return found;
    };
    const statusOf = async (guestId: string) =>
      (await db.query.guest.findFirst({ where: { id: guestId } }))?.status;
    const submittedFirst = async (guestId: string) => {
      await db
        .update(guestTable)
        .set({ submittedAt: new Date("2027-01-09T00:00:00Z") })
        .where(eq(guestTable.id, guestId));
    };
    const schedule = async (now = NOW, guestIds?: string[]) =>
      await scheduleWaitingGuests(db, {
        eventId,
        guestIds,
        now,
        replyToId: host.id,
        webUrl: WEB_URL,
      });

    beforeEach(async () => {
      await setUp({
        mode: "bulk",
        bulkDeadline: new Date("2027-01-10T12:00:00Z"),
      });
    });

    it("drafts a meeting for each waiting guest, never two on one host at once", async () => {
      const gina = await submit("gina@example.com", [slot("01:00")]);
      const hal = await submit("hal@example.com", [
        slot("01:00"),
        slot("01:30"),
      ]);

      const result = await schedule();

      expect(result).toEqual({ scheduled: 2, unplaced: 0 });
      expect(
        (await meetingsOf(db, eventId)).map(({ startsAt, meetingGuests }) => ({
          startsAt,
          guestIds: meetingGuests.map(({ guestId }) => guestId),
        }))
      ).toEqual([
        { startsAt: slot("01:00"), guestIds: [gina.id] },
        { startsAt: slot("01:30"), guestIds: [hal.id] },
      ]);
      expect(await statusOf(gina.id)).toBe("drafted");
      expect(await statusOf(hal.id)).toBe("drafted");
    });

    it("puts a later guest into a group meeting drafted earlier in the same run", async () => {
      await db.update(event).set({ groupCap: 2 });
      const gina = await submit("gina@example.com", [slot("01:00")]);
      const hal = await submit("hal@example.com", [slot("01:00")]);

      expect(await schedule()).toEqual({
        scheduled: 2,
        unplaced: 0,
      });
      expect(
        (await meetingsOf(db, eventId)).map(({ meetingGuests }) =>
          meetingGuests.map(({ guestId }) => guestId).sort()
        )
      ).toEqual([[gina.id, hal.id].sort()]);
    });

    it("serves guests in the order they submitted, marking those it cannot place unassigned", async () => {
      const gina = await submit("gina@example.com", [slot("01:00")]);
      const hal = await submit("hal@example.com", [slot("01:00")]);
      await db
        .update(guestTable)
        .set({ submittedAt: new Date("2027-01-09T00:00:00Z") })
        .where(eq(guestTable.id, hal.id));

      const result = await schedule();

      expect(result).toEqual({ scheduled: 1, unplaced: 1 });
      expect(await statusOf(hal.id)).toBe("drafted");
      expect(await statusOf(gina.id)).toBe("unassigned");
    });

    it("serves first the guests with the fewest times that can still be met", async () => {
      const gina = await submit("gina@example.com", [
        slot("01:00"),
        slot("01:30"),
      ]);
      const hal = await submit("hal@example.com", [slot("01:00")]);

      expect(await schedule()).toEqual({ scheduled: 2, unplaced: 0 });
      expect(
        (await meetingsOf(db, eventId)).map(({ startsAt, meetingGuests }) => ({
          startsAt,
          guestIds: meetingGuests.map(({ guestId }) => guestId),
        }))
      ).toEqual([
        { startsAt: slot("01:00"), guestIds: [hal.id] },
        { startsAt: slot("01:30"), guestIds: [gina.id] },
      ]);
    });

    it("emails a guest it cannot place a new link to choose again", async () => {
      const gina = await submit("gina@example.com", [slot("01:00")]);
      const hal = await submit("hal@example.com", [slot("01:00")]);
      await submittedFirst(gina.id);
      const before = (await emailsSent(db)).length;

      await schedule();

      const sent = (await emailsSent(db)).slice(before);
      expect(
        sent.map(({ to, replyTo, subject }) => ({ to, replyTo, subject }))
      ).toEqual([
        {
          to: "hal@example.com",
          replyTo: alice.email,
          subject: "No time found for Committee interviews",
        },
      ]);
      expect((await lastEmailedGuest(db)).id).toBe(hal.id);
      expect((await emailRecipients(db)).slice(before)).toEqual([
        { guestId: hal.id, replyToId: host.id },
      ]);
    });

    describe.each(["immediate", "bulk"] as const)(
      "once the deadline is reached in %s mode",
      (mode) => {
        // Two waiting guests who want the same time, so only the first gets a meeting.
        // The rules are set once they have booked, as those asking for verified emails would
        // otherwise need a code first.
        const scheduleLate = async (setRules?: () => Promise<void>) => {
          const gina = await submit("gina@example.com", [slot("01:00")]);
          const hal = await submit("hal@example.com", [slot("01:00")]);
          await submittedFirst(gina.id);
          await db.update(event).set({ mode });
          await setRules?.();
          const before = (await emailsSent(db)).length;

          const result = await schedule(new Date("2027-01-10T12:00:00Z"));

          expect(result).toEqual({ scheduled: 1, unplaced: 1 });
          expect(await statusOf(gina.id)).toBe("drafted");
          expect(await statusOf(hal.id)).toBe("unassigned");
          const sent = (await emailsSent(db)).slice(before);
          expect(sent.map(({ to }) => to)).toEqual(["hal@example.com"]);
          expect((await emailRecipients(db)).slice(before)).toEqual([
            { guestId: hal.id, replyToId: host.id },
          ]);

          return { hal, text: sent[0]?.text };
        };

        it("still schedules, sending no link to a guest it cannot place", async () => {
          const { text } = await scheduleLate();

          expect(text).not.toMatch(TOKEN_IN_LINK);
        });

        it("sends them a new link when guests can still change their times", async () => {
          const { hal, text } = await scheduleLate(
            async () => await setLateChanges(db, true)
          );

          expect(text).toMatch(TOKEN_IN_LINK);
          expect((await lastEmailedGuest(db)).id).toBe(hal.id);
        });

        it("sends no link when guests cannot change a booking at all", async () => {
          const { text } = await scheduleLate(async () => {
            await setLateChanges(db, true);
            await setChangeScope(db, "nothing");
          });

          expect(text).not.toMatch(TOKEN_IN_LINK);
        });
      }
    );

    it("does not place a guest at a time now outside the working hours", async () => {
      const gina = await submit("gina@example.com", [slot("01:00")]);
      const hal = await submit("hal@example.com", [
        slot("01:00"),
        slot("02:00"),
      ]);
      // 10:00 in Singapore is 02:00Z.
      await db.update(event).set({ startTime: "10:00", bulkDeadline: null });

      expect(await schedule()).toEqual({ scheduled: 1, unplaced: 1 });
      expect(await statusOf(gina.id)).toBe("unassigned");
      expect(await statusOf(hal.id)).toBe("drafted");
      expect(
        (await meetingsOf(db, eventId)).map(({ startsAt }) => startsAt)
      ).toEqual([slot("02:00")]);
    });

    it("does not email a guest who was already unassigned", async () => {
      const gina = await submit("gina@example.com", [slot("01:00")]);
      await db
        .update(guestTable)
        .set({ status: "unassigned" })
        .where(eq(guestTable.id, gina.id));
      const before = (await emailsSent(db)).length;

      expect(await schedule(slot("01:15"))).toEqual({
        scheduled: 0,
        unplaced: 1,
      });
      expect((await emailsSent(db)).length).toBe(before);
      expect(await statusOf(gina.id)).toBe("unassigned");
    });

    it("places unassigned guests too", async () => {
      const gina = await submit("gina@example.com", [slot("01:00")]);
      await db
        .update(guestTable)
        .set({ status: "unassigned" })
        .where(eq(guestTable.id, gina.id));

      expect(await schedule()).toEqual({
        scheduled: 1,
        unplaced: 0,
      });
      expect(await statusOf(gina.id)).toBe("drafted");
    });

    it("leaves out guests who have not chosen times", async () => {
      const invited = await insertGuest(db, { eventId, status: "invited" });

      expect(await schedule()).toEqual({
        scheduled: 0,
        unplaced: 0,
      });
      expect(await statusOf(invited.id)).toBe("invited");
      expect(await meetingsOf(db, eventId)).toEqual([]);
    });

    it("does not place a guest at a time that has started", async () => {
      const gina = await submit("gina@example.com", [slot("01:00")]);

      expect(await schedule(slot("01:15"))).toEqual({
        scheduled: 0,
        unplaced: 1,
      });
      expect(await statusOf(gina.id)).toBe("unassigned");
    });

    describe("for given guests only", () => {
      const guestRow = async (guestId: string) =>
        await db.query.guest.findFirst({ where: { id: guestId } });
      const guestsMet = async () =>
        (await meetingsOf(db, eventId)).flatMap(({ meetingGuests }) =>
          meetingGuests.map(({ guestId }) => guestId)
        );

      it("drafts meetings for them, leaving other waiting guests as they were", async () => {
        const gina = await submit("gina@example.com", [slot("01:00")]);
        const hal = await submit("hal@example.com", [slot("01:00")]);
        const ivy = await submit("ivy@example.com", [slot("02:00")]);
        // First in line for the time Hal wants, had she been given too.
        await submittedFirst(gina.id);
        await db
          .update(guestTable)
          .set({ status: "unassigned" })
          .where(eq(guestTable.id, ivy.id));
        const before = [await guestRow(gina.id), await guestRow(ivy.id)];
        const emailed = (await emailsSent(db)).length;

        expect(await schedule(NOW, [hal.id])).toEqual({
          scheduled: 1,
          unplaced: 0,
        });

        expect(await guestsMet()).toEqual([hal.id]);
        expect(await statusOf(hal.id)).toBe("drafted");
        expect([await guestRow(gina.id), await guestRow(ivy.id)]).toEqual(
          before
        );
        expect(await emailsSent(db)).toHaveLength(emailed);
      });

      it("emails a new link only to a given guest it newly cannot place", async () => {
        // Choices are still open once the slots have started, so a link is sent.
        await db
          .update(event)
          .set({ bulkDeadline: new Date("2027-01-11T12:00:00Z") })
          .where(eq(event.id, eventId));
        const gina = await submit("gina@example.com", [slot("01:00")]);
        const hal = await submit("hal@example.com", [slot("01:00")]);
        const ivy = await submit("ivy@example.com", [slot("01:00")]);
        await db
          .update(guestTable)
          .set({ status: "unassigned" })
          .where(eq(guestTable.id, ivy.id));
        const others = [await guestRow(gina.id), await guestRow(ivy.id)];
        const emailed = (await emailsSent(db)).length;

        // Everybody's only time has started.
        expect(await schedule(slot("01:15"), [hal.id, ivy.id])).toEqual({
          scheduled: 0,
          unplaced: 2,
        });

        expect(await statusOf(hal.id)).toBe("unassigned");
        expect((await emailRecipients(db)).slice(emailed)).toEqual([
          { guestId: hal.id, replyToId: host.id },
        ]);
        expect((await lastEmailedGuest(db)).id).toBe(hal.id);
        expect([await guestRow(gina.id), await guestRow(ivy.id)]).toEqual(
          others
        );
      });

      it.each(["invited", "drafted", "sent", "accepted", "cancelled"] as const)(
        "ignores a given guest who is %s, without counting them",
        async (status) => {
          const gina = await submit("gina@example.com", [slot("01:00")]);
          const hal = await submit("hal@example.com", [slot("01:30")]);
          const notGiven = await submit("ivy@example.com", [slot("02:00")]);
          await db
            .update(guestTable)
            .set({ status })
            .where(eq(guestTable.id, gina.id));
          const before = await guestRow(gina.id);
          const emailed = (await emailsSent(db)).length;

          expect(await schedule(NOW, [gina.id, hal.id])).toEqual({
            scheduled: 1,
            unplaced: 0,
          });

          expect(await guestsMet()).toEqual([hal.id]);
          expect(await guestRow(gina.id)).toEqual(before);
          expect(await statusOf(notGiven.id)).toBe("submitted");
          expect(await emailsSent(db)).toHaveLength(emailed);
        }
      );

      it("ignores guests of another event and ones that do not exist", async () => {
        const gina = await submit("gina@example.com", [slot("01:00")]);
        const notGiven = await submit("ivy@example.com", [slot("02:00")]);
        const otherEvent = await insertEvent(db);
        const stranger = await insertGuest(db, { eventId: otherEvent.id });
        const before = await guestRow(stranger.id);
        const emailed = (await emailsSent(db)).length;

        expect(
          await schedule(NOW, [stranger.id, newId("gst"), gina.id])
        ).toEqual({ scheduled: 1, unplaced: 0 });

        expect(await guestsMet()).toEqual([gina.id]);
        expect(await statusOf(notGiven.id)).toBe("submitted");
        expect(await guestRow(stranger.id)).toEqual(before);
        expect(await meetingsOf(db, otherEvent.id)).toEqual([]);
        expect(await emailsSent(db)).toHaveLength(emailed);
      });

      it("schedules nobody when given nobody", async () => {
        const gina = await submit("gina@example.com", [slot("01:00")]);

        expect(await schedule(NOW, [])).toEqual({ scheduled: 0, unplaced: 0 });
        expect(await statusOf(gina.id)).toBe("submitted");
      });
    });
  });
});
