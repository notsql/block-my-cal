import type { Database } from "@bmc/db";
import type { NewEvent } from "@bmc/db/schema/event";
import { event } from "@bmc/db/schema/event";
import type { EventMember } from "@bmc/db/schema/event-member";
import type { TimeRange } from "@bmc/models/time-range";
import { sql } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { hashToken } from "../../src/lib/token";
import { updateEvent } from "../../src/services/event.service";
import { inviteGuest } from "../../src/services/guest.service";
import {
  cancelBooking,
  changeChoices,
  getBooking,
  getBookingByToken,
  submitBooking,
} from "../../src/services/guest-booking.service";
import { scheduleWaitingGuests } from "../../src/services/guest-slot.service";
import {
  acceptMeeting,
  sendMeetings,
} from "../../src/services/meeting-status.service";
import type { TestUser } from "../helpers/db";
import {
  createTestDb,
  createUser,
  eventSettings,
  insertAccount,
  insertBlock,
  insertCalendarEvent,
  insertConnection,
  insertEvent,
  insertGuest,
  insertMeeting,
  insertMember,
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
  requireVerifiedEmails,
  setChangeScope,
  setLateChanges,
  setUpBookableEvent,
  slot,
  submitAs,
} from "../helpers/guest";

// Advisory locks held when changeChoices reads the guest's status, to show the read is
// made under the event lock, after which an organiser cannot send the guest's meeting.
const locksAtStatusRead: number[] = [];

vi.mock("../../src/services/guest.service", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("../../src/services/guest.service")>();

  return {
    ...original,
    findGuestWithEvent: async (db: Database, guestId: string) => {
      const result: unknown = await db.execute(
        sql`select 1 from pg_locks where locktype = 'advisory'`
      );
      const held =
        typeof result === "object" &&
        result !== null &&
        "rows" in result &&
        Array.isArray(result.rows)
          ? result.rows.length
          : -1;
      locksAtStatusRead.push(held);

      return await original.findGuestWithEvent(db, guestId);
    },
  };
});

// Wording that tells a guest they can change their booking.
const PROMISES_CHANGE = /(?:how you|you can|view or|to) change/iu;

describe("guest booking service", () => {
  let db: Database;
  let alice: TestUser;
  let eventId: string;
  let slug: string;
  let techId: string;
  let host: EventMember;

  const setUp = async (values: Partial<NewEvent> = {}, freeDay?: string) => {
    ({ alice, eventId, slug, techId, host } = await setUpBookableEvent(
      db,
      values,
      freeDay
    ));
  };

  const submit = async (email: string, starts: Date[], teamIds = [techId]) =>
    await submitAs(db, {
      slug,
      email,
      teamIds,
      times: interviewsAt(...starts),
    });

  const emails = async () => await emailsSent(db);

  const lastToken = async () => await lastEmailedToken(db);

  const guestByToken = async () => await lastEmailedGuest(db);

  const liveMeetings = async () => await meetingsOf(db, eventId);

  beforeEach(async () => {
    db = await createTestDb();
  });

  describe("submitBooking in immediate mode", () => {
    beforeEach(async () => {
      await setUp();
    });

    it("drafts a meeting for the guest and emails them their link", async () => {
      const booking = await submit("gina@example.com", [slot("02:00")]);

      const [drafted] = await liveMeetings();
      const guest = await guestByToken();

      expect(booking).toMatchObject({
        name: "Gina",
        email: "gina@example.com",
        status: "drafted",
        teamIds: [techId],
        times: interviewsAt(slot("02:00")),
        meeting: null,
      });
      expect(drafted).toMatchObject({
        status: "draft",
        startsAt: slot("02:00"),
        endsAt: slot("02:30"),
        teamSetKey: techId,
        meetingHosts: [{ memberId: host.id }],
        meetingTeams: [{ teamId: techId }],
        meetingGuests: [{ guestId: guest.id }],
      });
      expect(guest.submittedAt).toEqual(NOW);
      expect((await emails()).at(-1)).toMatchObject({
        to: "gina@example.com",
        replyTo: alice.email,
      });
      expect(await emailRecipients(db)).toEqual([
        { guestId: guest.id, replyToId: host.id },
      ]);
    });

    it("refuses when someone else has taken every time chosen", async () => {
      await submit("first@example.com", [slot("02:00")]);

      await expect(
        submit("second@example.com", [slot("02:00")])
      ).rejects.toMatchObject({ code: "CONFLICT" });
      expect(
        await db.query.guest.findFirst({
          where: { email: "second@example.com" },
        })
      ).toBeUndefined();
    });

    it("puts a second guest in the same group meeting", async () => {
      await db.update(event).set({ groupCap: 2 });

      await submit("first@example.com", [slot("02:00")]);
      await submit("second@example.com", [slot("02:00")]);

      const meetings = await liveMeetings();

      expect(meetings).toHaveLength(1);
      expect(meetings[0]?.meetingGuests).toHaveLength(2);
    });

    it("ignores chosen times that have started", async () => {
      await expect(
        submitBooking(db, {
          slug,
          name: "Gina",
          email: "gina@example.com",
          teamIds: [techId],
          times: interviewsAt(slot("01:00")),
          now: slot("01:15"),
          webUrl: WEB_URL,
        })
      ).rejects.toMatchObject({ code: "CONFLICT" });
    });

    it("refuses an email that has already booked", async () => {
      await submit("gina@example.com", [slot("01:00")]);

      await expect(
        submit("gina@example.com", [slot("02:00")])
      ).rejects.toMatchObject({ code: "CONFLICT" });
    });

    it("refuses a team the guest cannot choose", async () => {
      const otherEvent = await insertEvent(db);
      const other = await insertTeam(db, otherEvent.id, "Other");

      await expect(
        submit("gina@example.com", [slot("02:00")], [other.id])
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });

  describe("submitBooking", () => {
    it("refuses an event that is by invitation only", async () => {
      await setUp({ access: "invite_only" });

      await expect(
        submit("gina@example.com", [slot("02:00")])
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });

    it("refuses a closed event", async () => {
      await setUp({ status: "closed" });

      await expect(
        submit("gina@example.com", [slot("02:00")])
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });
  });

  describe("submitBooking in bulk mode", () => {
    beforeEach(async () => {
      await setUp({
        mode: "bulk",
        bulkDeadline: new Date("2027-01-10T12:00:00Z"),
      });
    });

    it("stores the choices without drafting a meeting", async () => {
      const booking = await submit("gina@example.com", [
        slot("02:00"),
        slot("01:00"),
      ]);

      expect(booking).toMatchObject({
        status: "submitted",
        times: interviewsAt(slot("01:00"), slot("02:00")),
      });
      expect(await liveMeetings()).toEqual([]);
    });

    it("refuses a time no panel could take", async () => {
      await expect(
        submit("gina@example.com", [slot("05:00")])
      ).rejects.toMatchObject({ code: "CONFLICT" });
    });
  });

  describe.each(["immediate", "bulk"] as const)(
    "when no host is free in %s mode",
    (mode) => {
      // 09:30 and 10:45 in Singapore are 01:30Z and 02:45Z, so 01:30Z and 02:00Z are open.
      const setUpNobodyFree = async (values: Partial<NewEvent> = {}) => {
        await setUp(
          {
            mode,
            startsOn: "2027-01-11",
            endsOn: "2027-01-12",
            startTime: "09:30",
            endTime: "10:45",
            ...values,
          },
          PAST_DAY
        );
      };

      const submitAt = async (now: Date, starts: Date[]) =>
        await submitBooking(db, {
          slug,
          name: "Gina",
          email: "gina@example.com",
          teamIds: [techId],
          times: interviewsAt(...starts),
          now,
          webUrl: WEB_URL,
        });

      const expectNothingStored = async () => {
        expect(await db.query.guest.findMany()).toEqual([]);
        expect(await emails()).toEqual([]);
      };

      it("keeps the guest waiting with the open times they chose, until a host is free then", async () => {
        await setUpNobodyFree();
        const chosen = [slot("02:00"), slot("01:30", "2027-01-12")];

        const booking = await submit("gina@example.com", chosen);

        expect(booking).toMatchObject({
          status: "submitted",
          teamIds: [techId],
          times: interviewsAt(...chosen),
          meeting: null,
        });
        expect(await liveMeetings()).toEqual([]);
        expect(await emails()).toMatchObject([
          {
            to: "gina@example.com",
            subject: expect.stringContaining("Your choices for"),
          },
        ]);

        await insertBlock(db, {
          eventId,
          memberId: host.id,
          startsAt: "2027-01-12T01:00:00Z",
          endsAt: "2027-01-12T03:00:00Z",
        });
        await scheduleWaitingGuests(db, {
          eventId,
          now: NOW,
          replyToId: host.id,
          webUrl: WEB_URL,
        });

        expect(await liveMeetings()).toMatchObject([
          { status: "draft", startsAt: slot("01:30", "2027-01-12") },
        ]);
      });

      it("refuses any time that is not open, storing nothing", async () => {
        await setUpNobodyFree();
        const notOpen = [
          // Before the working hours, and running past them.
          slot("01:00"),
          slot("02:30"),
          // The days either side of the event.
          slot("01:30", "2027-01-10"),
          slot("01:30", "2027-01-13"),
        ];

        for (const start of notOpen) {
          // biome-ignore lint/performance/noAwaitInLoops: one time after another.
          await expect(
            submit("gina@example.com", [slot("01:30"), start])
          ).rejects.toMatchObject({ code: "CONFLICT" });
        }

        await expectNothingStored();
        expect(await submit("gina@example.com", [slot("01:30")])).toMatchObject(
          { status: "submitted" }
        );
      });

      it("takes times up to 14 days ahead without an end date", async () => {
        await setUpNobodyFree({ endsOn: null });

        await expect(
          submit("gina@example.com", [slot("01:30", "2027-01-25")])
        ).rejects.toMatchObject({ code: "CONFLICT" });
        expect(
          await submit("gina@example.com", [slot("01:30", "2027-01-24")])
        ).toMatchObject({ status: "submitted" });
      });

      it("treats times that have started as it does when hosts are free", async () => {
        await setUpNobodyFree();
        const now = slot("01:45");

        await expect(submitAt(now, [slot("01:30")])).rejects.toMatchObject({
          code: "CONFLICT",
        });

        await expectNothingStored();

        // Only what is left of them counts.
        expect(
          await submitAt(now, [slot("01:30"), slot("02:00")])
        ).toMatchObject({ status: "submitted" });
      });

      it("moves a guest who changes to teams nobody is free for back to waiting", async () => {
        await setUp({ mode });
        const design = await insertTeam(db, eventId, "Design");
        await submit("gina@example.com", [slot("01:00")]);
        await requireVerifiedEmails(db);
        const guest = await guestByToken();
        const change = async (starts: Date[]) =>
          await changeChoices(db, {
            eventId,
            guestId: guest.id,
            token: "tok_from_the_email",
            teamIds: [design.id],
            times: interviewsAt(...starts),
            now: NOW,
            webUrl: WEB_URL,
          });

        expect(await change([slot("05:00")])).toMatchObject({
          status: "submitted",
          teamIds: [design.id],
          times: interviewsAt(slot("05:00")),
        });
        expect(await liveMeetings()).toEqual([]);

        await expect(
          change([slot("05:00", "2027-01-20")])
        ).rejects.toMatchObject({
          code: "CONFLICT",
        });
        expect(await getBooking(db, guest.id)).toMatchObject({
          times: interviewsAt(slot("05:00")),
        });
      });
    }
  );

  describe.each(["immediate", "bulk"] as const)(
    "around the deadline in %s mode",
    (mode) => {
      const DEADLINE = new Date("2027-01-10T12:00:00Z");
      const BEFORE = new Date("2027-01-10T11:59:59Z");
      const AFTER = new Date("2027-01-10T13:00:00Z");
      const PLACED = mode === "bulk" ? "submitted" : "drafted";

      const submitAt = async (now: Date, email = "gina@example.com") =>
        await submitBooking(db, {
          slug,
          name: "Gina",
          email,
          teamIds: [techId],
          times: interviewsAt(slot("02:00")),
          now,
          webUrl: WEB_URL,
        });

      const changeAt = async (now: Date, guestId: string) =>
        await changeChoices(db, {
          eventId,
          guestId,
          token: "tok_from_the_email",
          teamIds: [techId],
          times: interviewsAt(slot("02:30")),
          now,
          webUrl: WEB_URL,
        });

      const expectNoGuests = async () => {
        expect(await db.query.guest.findMany()).toEqual([]);
        expect(await liveMeetings()).toEqual([]);
        expect(await emails()).toEqual([]);
      };

      beforeEach(async () => {
        await setUp({ mode, bulkDeadline: DEADLINE });
      });

      it("books until the deadline is reached, then refuses, leaving no guest", async () => {
        await expect(submitAt(DEADLINE)).rejects.toMatchObject(DEADLINE_PASSED);
        await expect(submitAt(AFTER)).rejects.toMatchObject(DEADLINE_PASSED);
        await expectNoGuests();

        expect(await submitAt(BEFORE)).toMatchObject({ status: PLACED });
      });

      it("refuses new bookings after it even when guests can still change their times", async () => {
        await setLateChanges(db, true);

        await expect(submitAt(DEADLINE)).rejects.toMatchObject(DEADLINE_PASSED);
        await expect(submitAt(AFTER)).rejects.toMatchObject(DEADLINE_PASSED);
        await expectNoGuests();
      });

      it("books again once it is moved later or cleared, never changing the status", async () => {
        await expect(submitAt(AFTER)).rejects.toMatchObject(DEADLINE_PASSED);

        const moved = await updateEvent(db, eventId, {
          ...eventSettings,
          mode,
          bulkDeadline: "2027-01-11T06:00",
        });
        expect(moved.status).toBe("open");
        expect(await submitAt(AFTER)).toMatchObject({ status: PLACED });

        const cleared = await updateEvent(db, eventId, {
          ...eventSettings,
          mode,
          bulkDeadline: null,
          groupCap: 2,
        });
        expect(cleared.status).toBe("open");
        expect(await submitAt(AFTER, "hal@example.com")).toMatchObject({
          status: PLACED,
        });
      });

      it("refuses a guest's changes after it, keeping what they had, but lets them cancel", async () => {
        await submitAt(BEFORE);
        await requireVerifiedEmails(db);
        const guest = await guestByToken();
        const before = [await getBooking(db, guest.id), await liveMeetings()];

        await expect(changeAt(DEADLINE, guest.id)).rejects.toMatchObject(
          DEADLINE_PASSED
        );
        expect([await getBooking(db, guest.id), await liveMeetings()]).toEqual(
          before
        );

        expect((await cancelBooking(db, guest.id)).status).toBe("cancelled");
      });

      it("lets a guest accept after it, while taking nobody new", async () => {
        const guest = await insertGuest(db, { eventId });
        const drafted = await insertMeeting(db, {
          eventId,
          startsAt: "2027-01-11T01:00:00Z",
          endsAt: "2027-01-11T01:30:00Z",
          hosts: [host],
          guestIds: [guest.id],
          teamIds: [techId],
        });
        await sendMeetings(db, {
          eventId,
          meetingIds: [drafted.id],
          sender: { userId: alice.id, memberId: host.id },
          now: NOW,
          webUrl: WEB_URL,
        });

        await expect(submitAt(AFTER, "hal@example.com")).rejects.toMatchObject(
          DEADLINE_PASSED
        );
        expect(
          await acceptMeeting(db, { guestId: guest.id, now: AFTER })
        ).toMatchObject({ status: "accepted" });
      });

      it.each([
        ["cannot", false],
        ["can", true],
      ])(
        "refuses an invited guest's first choices after it when booked guests %s change theirs",
        async (_case, allowed) => {
          await setLateChanges(db, allowed);
          const invited = await insertGuest(db, { eventId, status: "invited" });

          await expect(changeAt(DEADLINE, invited.id)).rejects.toMatchObject(
            DEADLINE_PASSED
          );
          expect(await getBooking(db, invited.id)).toMatchObject({
            times: [],
            status: "invited",
            teamIds: [],
          });
          expect(await liveMeetings()).toEqual([]);
          expect(await emails()).toEqual([]);
        }
      );

      it("gives the deadline as the reason to an invited guest who sends no name", async () => {
        await setLateChanges(db, true);
        const nameless = await insertGuest(db, {
          eventId,
          name: "",
          status: "invited",
        });

        await expect(changeAt(DEADLINE, nameless.id)).rejects.toMatchObject(
          DEADLINE_PASSED
        );
        expect(await getBooking(db, nameless.id)).toMatchObject({
          name: "",
          times: [],
          status: "invited",
          teamIds: [],
        });
        expect(await liveMeetings()).toEqual([]);
        expect(await emails()).toEqual([]);
      });

      it("gives the deadline as the reason to a new guest with an unverified email", async () => {
        await db.update(event).set({ verifyEmail: true });
        await setLateChanges(db, true);

        await expect(submitAt(DEADLINE)).rejects.toMatchObject(DEADLINE_PASSED);
        await expectNoGuests();
      });

      it("refuses an invited guest's first choices once it is reached, not before", async () => {
        const invited = await insertGuest(db, { eventId, status: "invited" });

        await expect(changeAt(DEADLINE, invited.id)).rejects.toMatchObject(
          DEADLINE_PASSED
        );
        expect(await changeAt(BEFORE, invited.id)).toMatchObject({
          status: PLACED,
        });
      });

      it.each(["submitted", "drafted", "unassigned"] as const)(
        "lets a guest who is %s change their times after it when that is allowed",
        async (status) => {
          await setLateChanges(db, true);
          const guest = await insertGuest(db, { eventId, status });

          expect(await changeAt(AFTER, guest.id)).toMatchObject({
            times: interviewsAt(slot("02:30")),
            status: PLACED,
            teamIds: [techId],
          });
        }
      );

      it("refuses an unassigned guest after it when they cannot change a booking at all", async () => {
        await setLateChanges(db, true);
        await setChangeScope(db, "nothing");
        const guest = await insertGuest(db, { eventId, status: "unassigned" });

        await expect(changeAt(AFTER, guest.id)).rejects.toMatchObject(
          DEADLINE_PASSED
        );
      });

      it.each(["sent", "accepted", "cancelled"] as const)(
        "still refuses changes from a guest who is %s when they are allowed after it",
        async (status) => {
          await setLateChanges(db, true);
          const guest = await insertGuest(db, { eventId, status });

          await expect(changeAt(AFTER, guest.id)).rejects.toMatchObject({
            code: "CONFLICT",
          });
        }
      );

      it.each(["draft", "closed"] as const)(
        "refuses a booked guest's changes as before when the event is %s",
        async (status) => {
          await setLateChanges(db, true);
          const guest = await insertGuest(db, { eventId });
          await db.update(event).set({ status });

          await expect(changeAt(AFTER, guest.id)).rejects.toMatchObject({
            code: "BAD_REQUEST",
            message: "[guestSlot] This event is not taking bookings",
          });
        }
      );
    }
  );

  describe.each(["immediate", "bulk"] as const)(
    "on an event of several days with working hours in %s mode",
    (mode) => {
      // 09:30 and 10:45 in Singapore are 01:30Z and 02:45Z.
      const OUTSIDE = [slot("01:00"), slot("02:30")];

      beforeEach(async () => {
        await setUp({
          mode,
          startsOn: "2027-01-10",
          endsOn: "2027-01-12",
          startTime: "09:30",
          endTime: "10:45",
        });
      });

      it("books no interview that starts before them or finishes after them", async () => {
        for (const start of OUTSIDE) {
          // biome-ignore lint/performance/noAwaitInLoops: one time after another.
          await expect(
            submit("gina@example.com", [start])
          ).rejects.toMatchObject({ code: "CONFLICT" });
        }

        expect(await db.query.guest.findMany()).toEqual([]);
        expect(await liveMeetings()).toEqual([]);
        expect(await submit("gina@example.com", [slot("01:30")])).toMatchObject(
          { times: interviewsAt(slot("01:30")) }
        );
      });

      it("moves no guest to one either", async () => {
        await submit("gina@example.com", [slot("02:00")]);
        await requireVerifiedEmails(db);
        const guest = await guestByToken();

        for (const start of OUTSIDE) {
          // biome-ignore lint/performance/noAwaitInLoops: one time after another.
          await expect(
            changeChoices(db, {
              eventId,
              guestId: guest.id,
              token: "tok_from_the_email",
              teamIds: [techId],
              times: interviewsAt(start),
              now: NOW,
              webUrl: WEB_URL,
            })
          ).rejects.toMatchObject({ code: "CONFLICT" });
        }

        expect(await getBooking(db, guest.id)).toMatchObject({
          times: interviewsAt(slot("02:00")),
        });
      });
    }
  );

  describe("when guests cannot change a booking", () => {
    const CHANGE_REFUSED = {
      code: "FORBIDDEN",
      message: expect.stringContaining(
        "This event doesn't let guests change their booking"
      ),
    };

    const choose = async (guestId: string) =>
      await changeChoices(db, {
        eventId,
        guestId,
        token: "tok_from_the_email",
        teamIds: [techId],
        times: interviewsAt(slot("02:30")),
        now: NOW,
        webUrl: WEB_URL,
      });

    it.each<
      [
        string,
        "drafted" | "submitted",
        Partial<NewEvent>,
        "nothing" | "times_and_answers",
      ]
    >([
      [
        "submitted, with nothing to change",
        "submitted",
        { verifyEmail: true },
        "nothing",
      ],
      [
        "drafted through an invitation, with nothing to change",
        "drafted",
        { access: "invite_only" },
        "nothing",
      ],
      ["drafted and never verified", "drafted", {}, "times_and_answers"],
    ])(
      "refuses a guest who is %s, changing nothing",
      async (_case, status, values, changeScope) => {
        await setUp(values);
        await setChangeScope(db, changeScope);
        const guest = await insertGuest(db, { eventId, status });
        await insertMeeting(db, {
          eventId,
          startsAt: "2027-01-11T01:00:00Z",
          endsAt: "2027-01-11T01:30:00Z",
          hosts: [host],
          guestIds: status === "drafted" ? [guest.id] : [],
          teamIds: [techId],
        });
        const before = [await getBooking(db, guest.id), await liveMeetings()];

        await expect(choose(guest.id)).rejects.toMatchObject(CHANGE_REFUSED);

        expect([await getBooking(db, guest.id), await liveMeetings()]).toEqual(
          before
        );
        expect(await emails()).toEqual([]);
      }
    );

    it.each(["invited", "unassigned"] as const)(
      "still lets a guest who is %s choose, promising no later change",
      async (status) => {
        await setUp({ access: "invite_only" });
        await setChangeScope(db, "nothing");
        const guest = await insertGuest(db, { eventId, status });

        expect(await choose(guest.id)).toMatchObject({
          times: interviewsAt(slot("02:30")),
          status: "drafted",
        });
        expect((await emails()).at(-1)?.text).not.toMatch(PROMISES_CHANGE);
      }
    );

    it("does not tell a guest who books that they can change it", async () => {
      await setUp();

      await submit("gina@example.com", [slot("01:00")]);

      const sent = (await emails()).at(-1);
      expect(sent?.to).toBe("gina@example.com");
      expect(sent?.text).toContain("/g/");
      expect(sent?.text).not.toMatch(PROMISES_CHANGE);
    });

    it("says so on their own page", async () => {
      await setUp({ verifyEmail: true });
      const token = "tok_from_the_email";
      await insertGuest(db, { eventId, tokenHash: await hashToken(token) });
      expect((await getBookingByToken(db, token)).event).toMatchObject({
        changeScope: "times_and_answers",
      });

      await setChangeScope(db, "nothing");

      expect((await getBookingByToken(db, token)).event).toMatchObject({
        changeScope: "nothing",
      });
    });
  });

  describe("changeChoices", () => {
    it("moves a drafted guest, deleting the meeting they leave", async () => {
      await setUp();
      await submit("gina@example.com", [slot("01:00")]);
      await requireVerifiedEmails(db);
      const guest = await guestByToken();

      const booking = await changeChoices(db, {
        eventId,
        guestId: guest.id,
        token: await lastToken(),
        teamIds: [techId],
        times: interviewsAt(slot("02:30")),
        now: NOW,
        webUrl: WEB_URL,
      });

      const meetings = await liveMeetings();

      expect(booking).toMatchObject({
        status: "drafted",
        times: interviewsAt(slot("02:30")),
      });
      expect(meetings.map(({ startsAt }) => startsAt)).toEqual([slot("02:30")]);
      expect(await emails()).toHaveLength(2);
      expect((await emailRecipients(db)).at(-1)).toEqual({
        guestId: guest.id,
        replyToId: host.id,
      });
    });

    it("lets an invited guest make their first choices", async () => {
      await setUp({ access: "invite_only" });
      const invited = await inviteGuest(db, {
        eventId,
        name: "Gina",
        email: "gina@example.com",
        inviter: { memberId: host.id, name: alice.name },
        webUrl: WEB_URL,
      });

      const booking = await changeChoices(db, {
        eventId,
        guestId: invited.id,
        token: await lastToken(),
        teamIds: [techId],
        times: interviewsAt(slot("01:00")),
        now: NOW,
        webUrl: WEB_URL,
      });

      expect(booking.status).toBe("drafted");
    });

    it("reads the guest's status under the event lock", async () => {
      await setUp();
      await submit("gina@example.com", [slot("01:00")]);
      await requireVerifiedEmails(db);
      const guest = await guestByToken();
      locksAtStatusRead.length = 0;

      await changeChoices(db, {
        eventId,
        guestId: guest.id,
        token: await lastToken(),
        teamIds: [techId],
        times: interviewsAt(slot("02:30")),
        now: NOW,
        webUrl: WEB_URL,
      });

      expect(locksAtStatusRead).toEqual([1]);
    });

    it("refuses a guest whose meeting has been sent", async () => {
      await setUp();
      const sent = await insertGuest(db, { eventId, status: "sent" });

      await expect(
        changeChoices(db, {
          eventId,
          guestId: sent.id,
          token: "unused",
          teamIds: [techId],
          times: interviewsAt(slot("01:00")),
          now: NOW,
          webUrl: WEB_URL,
        })
      ).rejects.toMatchObject({ code: "CONFLICT" });
    });

    describe("for a guest invited without a name", () => {
      const nameless = async () => {
        await setUp({ access: "invite_only" });

        return await insertGuest(db, { eventId, name: "", status: "invited" });
      };

      const choose = async (
        guestId: string,
        choices: { name?: string; times?: TimeRange[] } = {}
      ) =>
        await changeChoices(db, {
          eventId,
          guestId,
          token: "tok_from_the_email",
          teamIds: [techId],
          times: interviewsAt(slot("01:00")),
          now: NOW,
          webUrl: WEB_URL,
          ...choices,
        });

      const nameOf = async (guestId: string) =>
        (await db.query.guest.findFirst({ where: { id: guestId } }))?.name;

      it("saves the name sent with their first choices", async () => {
        const guest = await nameless();

        const booking = await choose(guest.id, { name: "Gina" });

        expect(booking).toMatchObject({
          name: "Gina",
          status: "drafted",
          times: interviewsAt(slot("01:00")),
        });
        expect(await nameOf(guest.id)).toBe("Gina");
      });

      it("refuses choices with no name, saving nothing", async () => {
        const guest = await nameless();

        await expect(choose(guest.id)).rejects.toMatchObject({
          code: "BAD_REQUEST",
          message: "[guestBooking] Enter your name",
        });

        expect(await getBooking(db, guest.id)).toMatchObject({
          name: "",
          status: "invited",
          times: [],
          teamIds: [],
        });
        expect(await liveMeetings()).toEqual([]);
        expect(await emails()).toEqual([]);
      });

      it("keeps the name only if the choices are saved too", async () => {
        const guest = await nameless();

        await expect(
          choose(guest.id, { name: "Gina", times: interviewsAt(slot("05:00")) })
        ).rejects.toMatchObject({ code: "CONFLICT" });
        expect(await nameOf(guest.id)).toBe("");

        await choose(guest.id, { name: "Gina" });
        expect(await nameOf(guest.id)).toBe("Gina");
      });

      it("ignores a name sent once they have one", async () => {
        const guest = await nameless();
        await choose(guest.id, { name: "Gina" });

        const booking = await choose(guest.id, {
          name: "Someone Else",
          times: interviewsAt(slot("02:00")),
        });

        expect(booking).toMatchObject({
          name: "Gina",
          times: interviewsAt(slot("02:00")),
        });
        expect(await nameOf(guest.id)).toBe("Gina");
      });
    });
  });

  describe("cancelBooking", () => {
    it("cancels a drafted guest and deletes their meeting", async () => {
      await setUp();
      await submit("gina@example.com", [slot("01:00")]);
      const guest = await guestByToken();

      const booking = await cancelBooking(db, guest.id);

      expect(booking.status).toBe("cancelled");
      expect(await liveMeetings()).toEqual([]);
    });

    it("keeps a group meeting other guests are still in", async () => {
      await setUp({ groupCap: 2 });
      await submit("first@example.com", [slot("01:00")]);
      const first = await guestByToken();
      await submit("second@example.com", [slot("01:00")]);

      await cancelBooking(db, first.id);

      const [kept] = await liveMeetings();

      expect(kept?.meetingGuests).toHaveLength(1);
    });

    it("lets a guest whose meeting was sent cancel, telling them and the panel", async () => {
      await setUp();
      await submit("gina@example.com", [slot("01:00")]);
      const guest = await guestByToken();
      const [drafted] = await liveMeetings();
      await sendMeetings(db, {
        eventId,
        meetingIds: [drafted?.id ?? ""],
        sender: { userId: alice.id, memberId: host.id },
        now: NOW,
        webUrl: WEB_URL,
      });
      const before = (await emails()).length;

      const booking = await cancelBooking(db, guest.id);

      expect(booking.status).toBe("cancelled");
      expect((await liveMeetings())[0]?.status).toBe("cancelled");
      expect((await emails()).slice(before).map(({ to }) => to)).toEqual([
        alice.email,
        "gina@example.com",
      ]);
      expect((await emailRecipients(db)).slice(before)).toEqual([
        { memberId: host.id, replyToId: host.id },
        { guestId: guest.id, replyToId: host.id },
      ]);
    });
  });

  describe("getBookingByToken", () => {
    const TOKEN = "tok_from_the_email";

    it("reads the guest, booking and event in one query", async () => {
      await setUp();
      await insertGuest(db, { eventId, tokenHash: await hashToken(TOKEN) });
      const readGuest = vi.spyOn(db.query.guest, "findFirst");
      const readEvent = vi.spyOn(db.query.event, "findFirst");

      const booking = await getBookingByToken(db, TOKEN);

      expect(booking).toMatchObject({ name: "Gina", status: "submitted" });
      expect(booking.event).toMatchObject({
        status: "open",
        teams: [{ id: techId, name: "Tech" }],
      });
      expect(readGuest).toHaveBeenCalledTimes(1);
      expect(readEvent).not.toHaveBeenCalled();
    });

    it.each([true, false])(
      "says whether times can change after the deadline (%s)",
      async (allowed) => {
        await setUp();
        await setLateChanges(db, allowed);
        await insertGuest(db, { eventId, tokenHash: await hashToken(TOKEN) });

        expect((await getBookingByToken(db, TOKEN)).event).toMatchObject({
          allowLateChanges: allowed,
        });
      }
    );

    it("refuses a token that matches no guest", async () => {
      await setUp();

      await expect(getBookingByToken(db, "not-a-token")).rejects.toMatchObject({
        code: "UNAUTHORIZED",
      });
    });

    it("leaves the event out once it is no longer published", async () => {
      await setUp();
      await insertGuest(db, { eventId, tokenHash: await hashToken(TOKEN) });
      await db.update(event).set({ status: "draft" });

      expect((await getBookingByToken(db, TOKEN)).event).toBeNull();
    });
  });

  describe("getBooking", () => {
    it("shows the meeting once it has been sent", async () => {
      await setUp();
      const guest = await insertGuest(db, { eventId, status: "sent" });
      await insertMeeting(db, {
        eventId,
        startsAt: "2027-01-11T01:00:00Z",
        endsAt: "2027-01-11T01:30:00Z",
        status: "sent",
        hosts: [host],
        guestIds: [guest.id],
      });

      expect((await getBooking(db, guest.id)).meeting).toEqual({
        startsAt: slot("01:00"),
        endsAt: slot("01:30"),
        format: "online",
        roomName: null,
        meetUrl: null,
        onOrganiserCalendar: false,
      });
    });

    it("gives the Meet link once the meeting is on the organiser's calendar", async () => {
      await setUp();
      const guest = await insertGuest(db, { eventId, status: "accepted" });
      const sent = await insertMeeting(db, {
        eventId,
        startsAt: "2027-01-11T01:00:00Z",
        endsAt: "2027-01-11T01:30:00Z",
        status: "sent",
        hosts: [host],
        guestIds: [guest.id],
        meetUrl: "https://meet.google.com/abc-defg-hij",
      });
      await insertCalendarEvent(db, {
        meetingId: sent.id,
        kind: "google-calendar",
        eventId: "abc123",
      });

      expect((await getBooking(db, guest.id)).meeting).toMatchObject({
        meetUrl: "https://meet.google.com/abc-defg-hij",
        onOrganiserCalendar: true,
      });
    });

    it("ignores a calendar linked by somebody removed from the event", async () => {
      await setUp();
      const olive = await createUser(db, "olive");
      await insertMember(db, {
        eventId,
        user: olive,
        role: "organiser",
        status: "removed",
      });
      const hers = await insertAccount(db, {
        providerId: "microsoft",
        scope: "Calendars.ReadWrite",
        user: olive,
      });
      await insertConnection(db, {
        accountId: hers.id,
        eventId,
        kind: "outlook-calendar",
      });
      const guest = await insertGuest(db, { eventId, status: "accepted" });
      const sent = await insertMeeting(db, {
        eventId,
        startsAt: "2027-01-11T01:00:00Z",
        endsAt: "2027-01-11T01:30:00Z",
        status: "sent",
        hosts: [host],
        guestIds: [guest.id],
      });
      await insertCalendarEvent(db, {
        meetingId: sent.id,
        kind: "google-calendar",
        eventId: "abc123",
      });

      // As with no calendar linked: the invite already sent still stands.
      expect((await getBooking(db, guest.id)).meeting).toMatchObject({
        onOrganiserCalendar: true,
      });
    });

    it("gives the Teams link once the meeting is on the organiser's Outlook", async () => {
      await setUp();
      const guest = await insertGuest(db, { eventId, status: "accepted" });
      const sent = await insertMeeting(db, {
        eventId,
        startsAt: "2027-01-11T01:00:00Z",
        endsAt: "2027-01-11T01:30:00Z",
        status: "sent",
        hosts: [host],
        guestIds: [guest.id],
        meetUrl: "https://teams.microsoft.com/l/meetup-join/abc",
      });
      await insertCalendarEvent(db, {
        meetingId: sent.id,
        kind: "outlook-calendar",
        eventId: "AAMk-1",
      });

      expect((await getBooking(db, guest.id)).meeting).toMatchObject({
        meetUrl: "https://teams.microsoft.com/l/meetup-join/abc",
        onOrganiserCalendar: true,
      });
    });

    it("gives the organiser's own link with no calendar linked", async () => {
      await setUp();
      const guest = await insertGuest(db, { eventId, status: "accepted" });
      await insertMeeting(db, {
        eventId,
        startsAt: "2027-01-11T01:00:00Z",
        endsAt: "2027-01-11T01:30:00Z",
        status: "sent",
        hosts: [host],
        guestIds: [guest.id],
      });
      await db
        .update(event)
        .set({ video: "custom", videoUrl: "https://zoom.us/j/123" });

      expect((await getBooking(db, guest.id)).meeting).toMatchObject({
        meetUrl: "https://zoom.us/j/123",
        onOrganiserCalendar: false,
      });
    });
  });
});
