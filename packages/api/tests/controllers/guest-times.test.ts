import type { Database } from "@bmc/db";
import { availabilityBlock } from "@bmc/db/schema/availability-block";
import type { NewEvent } from "@bmc/db/schema/event";
import { event } from "@bmc/db/schema/event";
import type { EventMember } from "@bmc/db/schema/event-member";
import { guestTeam } from "@bmc/db/schema/guest-team";
import type { PGlite } from "@electric-sql/pglite";
import { call } from "@orpc/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { hashToken } from "../../src/lib/token";
import { appRouter } from "../../src/router";
import type { TestUser } from "../helpers/db";
import {
  contextFor,
  createTestDbWithClient,
  insertBlock,
  insertGuest,
  insertMeeting,
  refusing,
} from "../helpers/db";
import {
  DEADLINE_PASSED,
  emailsSent,
  insertOldTimes,
  meetingsOf,
  requireVerifiedEmails,
  setTimes,
  setUpBookableEvent,
  slot,
  span,
} from "../helpers/guest";

// Far enough ahead that the times stay in the future.
const DAY = "2099-01-11";
const NEXT_DAY = "2099-01-12";
const TOKEN = "tok_from_the_email";

const at = (time: string) => slot(time, DAY);
const from = (start: string, end: string) => span(start, end, DAY);

interface Times {
  slotStarts?: Date[];
  times?: { endsAt: Date; startsAt: Date }[];
}

// Interviews last 30 minutes, and the only host is free from 01:00Z to 03:00Z on the day.
describe("the ranges of time a guest is free", () => {
  let client: PGlite;
  let db: Database;
  let alice: TestUser;
  let host: EventMember;
  let eventId: string;
  let slug: string;
  let techId: string;

  const anyone = () => ({ context: contextFor(db, null) });
  const asAlice = () => ({ context: contextFor(db, alice) });

  const setEvent = async (values: Partial<NewEvent>) => {
    await db.update(event).set(values);
  };

  const submit = async (choices: Times, teamIds = [techId]) =>
    await call(
      appRouter.guestBooking.submit,
      { slug, name: "Gina", email: "gina@example.com", teamIds, ...choices },
      anyone()
    );

  const getMine = async (token: string) =>
    await call(appRouter.guestBooking.getMine, { token }, anyone());

  const listGuests = async () =>
    await call(appRouter.guest.list, { eventId }, asAlice());

  const freeOnly = async (start: string, end: string) => {
    await db.delete(availabilityBlock);
    await insertBlock(db, {
      eventId,
      memberId: host.id,
      startsAt: at(start).toISOString(),
      endsAt: at(end).toISOString(),
    });
  };

  // Only the clock: the database still needs its timers.
  const setNow = (time: string) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(at(time));
  };

  beforeEach(async () => {
    ({ client, db } = await createTestDbWithClient());
    ({ alice, eventId, slug, techId, host } = await setUpBookableEvent(
      db,
      { startsOn: DAY, endsOn: NEXT_DAY },
      DAY
    ));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("booking with them", () => {
    it("merges them, and gives them back with the old starts they hold", async () => {
      const choices = {
        times: [
          from("01:50", "02:05"),
          from("02:00", "02:40"),
          from("01:10", "01:50"),
        ],
      };
      const merged = {
        times: [from("01:10", "02:40")],
        slotStarts: [at("01:30"), at("02:00")],
      };

      const { token, ...booked } = await submit(choices);

      expect(booked).toMatchObject({ status: "drafted", ...merged });
      expect(await getMine(token)).toMatchObject(merged);
      expect(await listGuests()).toMatchObject([merged]);
    });

    it("still takes old starts, each as long as an interview", async () => {
      const booked = await submit({
        slotStarts: [at("02:30"), at("01:30"), at("01:00")],
      });

      expect(booked).toMatchObject({
        times: [from("01:00", "02:00"), from("02:30", "03:00")],
        slotStarts: [at("01:00"), at("01:30"), at("02:30")],
      });
    });

    it("goes by the ranges when sent both", async () => {
      const booked = await submit({
        slotStarts: [at("01:00")],
        times: [from("02:10", "02:40")],
      });

      expect(booked.times).toEqual([from("02:10", "02:40")]);
      expect(await meetingsOf(db, eventId)).toMatchObject([
        from("02:10", "02:40"),
      ]);
    });

    // Sent with an old start that is free, so that only the ranges can be at fault.
    it.each([
      ["a range that ends before it starts", [from("02:00", "01:00")]],
      ["a range with no length", [from("01:00", "01:00")]],
      [
        "no range as long as an interview once merged",
        [from("01:00", "01:15"), from("01:15", "01:25")],
      ],
      [
        "over 200 ranges",
        Array.from({ length: 201 }, () => from("01:00", "02:00")),
      ],
    ])("refuses %s", async (_case, times) => {
      await expect(
        submit({ slotStarts: [at("01:00")], times })
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
      expect(await listGuests()).toEqual([]);
    });

    it("refuses with a conflict when too little of them is still to come", async () => {
      setNow("01:20");

      await expect(
        submit({ times: [from("01:00", "01:45")] })
      ).rejects.toMatchObject({ code: "CONFLICT" });
    });

    it("drafts a meeting when any of them allows one", async () => {
      const booked = await submit({
        times: [from("02:00", "02:30"), from("10:00", "11:00")],
      });

      expect(booked.status).toBe("drafted");
      expect(await meetingsOf(db, eventId)).toMatchObject([
        from("02:00", "02:30"),
      ]);
    });

    it("needs all that is left of each to be on offer in bulk mode", async () => {
      await setEvent({ mode: "bulk" });
      setNow("01:20");

      await expect(
        submit({ times: [from("01:30", "02:00"), from("02:20", "03:05")] })
      ).rejects.toMatchObject({ code: "CONFLICT" });
      expect(await submit({ times: [from("00:30", "02:10")] })).toMatchObject({
        status: "submitted",
      });
    });

    // No teams is the All team, which nobody here is on.
    it.each(["immediate", "bulk"] as const)(
      "keeps the guest waiting in %s mode while nobody is free, if the event is open then",
      async (mode) => {
        await setEvent({ mode, startTime: "09:30", endTime: "17:00" });

        // 09:00 and 13:10 in Singapore.
        await expect(
          submit({ times: [from("01:00", "02:30")] }, [])
        ).rejects.toMatchObject({ code: "CONFLICT" });
        expect(
          await submit({ times: [from("05:10", "06:00")] }, [])
        ).toMatchObject({
          status: "submitted",
          times: [from("05:10", "06:00")],
        });
        expect(await meetingsOf(db, eventId)).toEqual([]);
      }
    );
  });

  describe("listing the times on offer", () => {
    const list = async (token?: string, teamIds = [techId]) =>
      await call(
        appRouter.guestSlot.listTimes,
        { slug, teamIds, token },
        anyone()
      );

    it("gives every time an interview could be held, off the old grid too", async () => {
      await freeOnly("01:10", "02:25");

      expect(await list()).toEqual({
        isNoneFree: false,
        times: [from("01:10", "02:25")],
      });
      expect(
        await call(
          appRouter.guestSlot.list,
          { slug, teamIds: [techId] },
          anyone()
        )
      ).toEqual([at("01:30")]);
    });

    it("counts a guest's own draft as free, for their own link only", async () => {
      const { token } = await submit({ times: [from("01:00", "01:30")] });

      expect((await list(token)).times).toEqual([from("01:00", "03:00")]);
      expect((await list()).times).toEqual([from("01:30", "03:00")]);
    });

    it("gives every time the event is open when nobody is free", async () => {
      await setEvent({ startTime: "09:00", endTime: "10:15" });

      expect(await list(undefined, [])).toEqual({
        isNoneFree: true,
        times: [from("01:00", "02:15"), span("01:00", "02:15", NEXT_DAY)],
      });

      await setEvent({ endsOn: null });
      const { times } = await list(undefined, []);

      expect(times).toHaveLength(14);
      expect(times.at(-1)).toEqual(span("01:00", "02:15", "2099-01-24"));
    });

    it("has the same limit and deadline as the old list", async () => {
      const keys: string[] = [];

      await expect(
        call(
          appRouter.guestSlot.listTimes,
          { slug, teamIds: [techId] },
          {
            context: contextFor(db, null, {
              slotLimits: { byIp: refusing(keys) },
            }),
          }
        )
      ).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
      expect(keys).toEqual(["203.0.113.7"]);

      await setEvent({ bulkDeadline: new Date("2020-01-01T00:00:00Z") });
      await expect(list()).rejects.toMatchObject(DEADLINE_PASSED);
    });
  });

  describe("saved in a draft", () => {
    const verify = async () => {
      const email = "gina@example.com";
      await call(appRouter.guestBooking.sendCode, { slug, email }, anyone());
      const code = (await emailsSent(db)).at(-1)?.subject.slice(0, 6) ?? "";

      return await call(
        appRouter.guestBooking.verifyCode,
        { slug, email, code },
        anyone()
      );
    };

    beforeEach(async () => {
      await requireVerifiedEmails(db);
    });

    it("come back merged", async () => {
      const { proof } = await verify();

      await call(
        appRouter.guestBooking.saveDraft,
        {
          slug,
          email: "gina@example.com",
          proof,
          name: "Gina",
          answers: [],
          teamIds: [],
          times: [from("02:00", "02:40"), from("01:10", "02:00")],
        },
        anyone()
      );

      expect((await verify()).draft).toMatchObject({
        times: [from("01:10", "02:40")],
        slotStarts: [at("01:30"), at("02:00")],
      });
    });

    it("come back when saved as starts before times were ranges", async () => {
      const { id } = await insertGuest(db, { eventId, status: "draft" });
      await insertOldTimes(db, id, [at("01:00"), at("01:30")]);

      expect((await verify()).draft).toMatchObject({
        times: [from("01:00", "02:00")],
        slotStarts: [at("01:00"), at("01:30")],
      });
    });
  });

  describe("for a guest who chose before times were ranges", () => {
    const OLD_STARTS = ["01:00", "01:30", "02:30"].map(at);
    const AS_RANGES = [from("01:00", "02:00"), from("02:30", "03:00")];

    const insertOldGuest = async (status: "drafted" | "submitted") => {
      const added = await insertGuest(db, {
        eventId,
        status,
        submittedAt: new Date("2027-01-01T00:00:00Z"),
        tokenHash: await hashToken(TOKEN),
      });
      await db.insert(guestTeam).values({ guestId: added.id, teamId: techId });
      await insertOldTimes(db, added.id, OLD_STARTS);

      return added.id;
    };

    it("shows them to the guest and the organisers", async () => {
      await insertOldGuest("submitted");

      const shown = { times: AS_RANGES, slotStarts: OLD_STARTS };
      expect(await getMine(TOKEN)).toMatchObject(shown);
      expect(await listGuests()).toMatchObject([shown]);
    });

    it("schedules them inside those times, not only at the old starts", async () => {
      const guestId = await insertOldGuest("submitted");
      await freeOnly("01:10", "01:45");

      expect(
        await call(
          appRouter.meeting.scheduleGuests,
          { eventId, guestIds: [guestId] },
          asAlice()
        )
      ).toEqual({ scheduled: 1, unplaced: 0 });
      // 01:10 and 01:15 leave the host the same five minutes over, so the earlier wins.
      expect(await meetingsOf(db, eventId)).toMatchObject([
        from("01:10", "01:40"),
      ]);
    });

    it("offers their meeting those times", async () => {
      const guestId = await insertOldGuest("drafted");
      await insertMeeting(db, {
        eventId,
        startsAt: at("01:00").toISOString(),
        endsAt: at("01:30").toISOString(),
        guestIds: [guestId],
        hosts: [host],
        teamIds: [techId],
      });

      const [options] = await call(
        appRouter.meetingEdit.options,
        { eventId },
        asAlice()
      );

      expect(options?.startsAts).toEqual(
        ["01:00", "01:15", "01:30", "02:30"].map(at)
      );
    });

    it("replaces them when the guest chooses again, leaving none of the old", async () => {
      await insertOldGuest("submitted");
      await requireVerifiedEmails(db);

      const changed = await call(
        appRouter.guestBooking.changeSlots,
        { token: TOKEN, teamIds: [techId], times: [from("02:05", "02:50")] },
        anyone()
      );

      expect(changed).toMatchObject({
        status: "drafted",
        times: [from("02:05", "02:50")],
        slotStarts: [],
      });
      expect(await db.query.guestSlotChoice.findMany()).toEqual([]);
      const { rows } = await client.query(
        "select count(*)::int as total from guest_availability"
      );
      expect(rows).toEqual([{ total: 1 }]);
    });

    // As when the old server takes a change while a new version is being deployed.
    it("goes by old starts written after ranges, until the guest chooses again", async () => {
      const { id } = await insertGuest(db, {
        eventId,
        status: "submitted",
        tokenHash: await hashToken(TOKEN),
      });
      await setTimes(db, id, [from("01:00", "01:45")]);
      await insertOldTimes(db, id, [at("02:00"), at("02:30")]);
      await requireVerifiedEmails(db);

      const old = {
        times: [from("02:00", "03:00")],
        slotStarts: [at("02:00"), at("02:30")],
      };
      expect(await getMine(TOKEN)).toMatchObject(old);
      expect(await listGuests()).toMatchObject([old]);

      const chosen = { times: [from("01:10", "01:50")] };
      await call(
        appRouter.guestBooking.changeSlots,
        { token: TOKEN, teamIds: [techId], ...chosen },
        anyone()
      );

      expect(await getMine(TOKEN)).toMatchObject(chosen);
      expect(await listGuests()).toMatchObject([chosen]);
      expect(await db.query.guestSlotChoice.findMany()).toEqual([]);
    });
  });
});
