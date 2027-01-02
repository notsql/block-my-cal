import type { Database } from "@bmc/db";
import { newId } from "@bmc/db/lib/id";
import type { Event } from "@bmc/db/schema/event";
import { memberAvailability } from "@bmc/db/schema/member-availability";
import { team } from "@bmc/db/schema/team";
import type { PGlite } from "@electric-sql/pglite";
import { beforeEach, describe, expect, it } from "vitest";

import {
  closeEvent,
  createEvent,
  deleteEvent,
  getEvent,
  getPublicEvent,
  listEventsForUser,
  openEvent,
  setFormMessage,
  updateEvent,
} from "../../src/services/event.service";
import type { TestUser } from "../helpers/db";
import {
  createTestDbWithClient,
  createUser,
  eventSettings,
  insertBlock,
  insertEvent,
  insertMember,
  insertRoom,
  insertTeam,
} from "../helpers/db";
import {
  changeMemberAsLockIsTaken,
  takesEventLock,
} from "../helpers/event-lock";
import { setLateChanges } from "../helpers/guest";

const PUBLIC_SLUG = /^[0-9a-hjkmnp-tv-z]{10}$/u;
const HOURS = {
  startsAt: "2027-01-11T01:00:00Z",
  endsAt: "2027-01-11T04:00:00Z",
};
const NEEDS_AVAILABILITY = {
  code: "BAD_REQUEST",
  message:
    "[event] At least one person needs to set their availability before you can open bookings.",
};

describe("event service", () => {
  let client: PGlite;
  let db: Database;
  let alice: TestUser;
  let bob: TestUser;

  // Someone on the event who has set their availability.
  const addAvailableMember = async (
    eventId: string,
    values: {
      role?: "host" | "organiser";
      status?: "active" | "invited" | "removed";
    } = {}
  ) => {
    const member = await insertMember(db, {
      eventId,
      user: bob,
      role: "host",
      status: "active",
      ...values,
    });
    await insertBlock(db, { eventId, memberId: member.id, ...HOURS });

    return member;
  };

  beforeEach(async () => {
    ({ client, db } = await createTestDbWithClient());
    alice = await createUser(db, "alice");
    bob = await createUser(db, "bob");
  });

  describe("createEvent", () => {
    it("creates a draft event with a random public slug", async () => {
      const created = await createEvent(db, alice, eventSettings);

      expect(created).toMatchObject({ ...eventSettings, status: "draft" });
      expect(created.id.startsWith("evt_")).toBe(true);
      expect(created.publicSlug).toMatch(PUBLIC_SLUG);
    });

    it("makes the creator an active organiser", async () => {
      const created = await createEvent(db, alice, eventSettings);

      const members = await db.query.eventMember.findMany({
        where: { eventId: created.id },
      });

      expect(members).toEqual([
        expect.objectContaining({
          userId: alice.id,
          email: alice.email,
          role: "organiser",
          status: "active",
        }),
      ]);
    });
  });

  describe("listEventsForUser", () => {
    it("lists only events where the user is an active member, with their role", async () => {
      const organised = await createEvent(db, alice, eventSettings);
      const hosted = await insertEvent(db, { name: "Hosted" });
      await insertMember(db, {
        eventId: hosted.id,
        user: alice,
        role: "host",
        status: "active",
      });
      const removed = await insertEvent(db, { name: "Removed" });
      await insertMember(db, {
        eventId: removed.id,
        user: alice,
        role: "host",
        status: "removed",
      });
      await createEvent(db, bob, { ...eventSettings, name: "Bob's" });

      const listed = await listEventsForUser(db, alice.id);

      expect(listed.map(({ id, role }) => ({ id, role }))).toEqual(
        expect.arrayContaining([
          { id: organised.id, role: "organiser" },
          { id: hosted.id, role: "host" },
        ])
      );
      expect(listed).toHaveLength(2);
    });
  });

  describe("listEventsForUser order", () => {
    it("lists the newest event first", async () => {
      const ids = await Promise.all(
        ["01", "03", "02"].map(async (day) => {
          const created = await insertEvent(db, {
            createdAt: new Date(`2026-12-${day}T00:00:00Z`),
          });
          await insertMember(db, {
            eventId: created.id,
            user: alice,
            role: "host",
            status: "active",
          });
          return created.id;
        })
      );

      const listed = await listEventsForUser(db, alice.id);

      expect(listed.map(({ id }) => id)).toEqual([ids[1], ids[2], ids[0]]);
    });
  });

  describe("getEvent", () => {
    it("returns the event", async () => {
      const created = await createEvent(db, alice, eventSettings);

      expect(await getEvent(db, created.id)).toEqual(created);
    });

    it("throws NOT_FOUND for an unknown event, naming the module", async () => {
      await expect(getEvent(db, newId("evt"))).rejects.toMatchObject({
        code: "NOT_FOUND",
        message: "[event] Event not found",
      });
    });
  });

  describe("updateEvent", () => {
    it("replaces the settings and keeps status and slug", async () => {
      const created = await createEvent(db, alice, eventSettings);
      const settings = {
        ...eventSettings,
        name: "Renamed",
        mode: "bulk",
        bulkDeadline: "2027-01-08T18:00",
        autoReassign: true,
      } as const;

      const updated = await updateEvent(db, created.id, settings);

      expect(updated).toMatchObject({
        ...settings,
        // Typed as 18:00 in the event's zone, Singapore, so 10:00 UTC.
        bulkDeadline: new Date("2027-01-08T10:00:00Z"),
        status: "draft",
        publicSlug: created.publicSlug,
      });
    });

    it("takes the event lock, so it waits for an assignment in progress", async () => {
      const { id } = await insertEvent(db);

      expect(
        await takesEventLock(db, id, (tx) => updateEvent(tx, id, eventSettings))
      ).toBe(true);
    });
  });

  describe("setFormMessage", () => {
    it("saves the message of that event only", async () => {
      const [{ id }, other] = await Promise.all([
        insertEvent(db),
        insertEvent(db),
      ]);

      const saved = await setFormMessage(db, {
        eventId: id,
        message: "Welcome!\nBring ID.",
      });

      expect(saved).toEqual({ formMessage: "Welcome!\nBring ID." });
      expect((await getEvent(db, id)).formMessage).toBe("Welcome!\nBring ID.");
      expect((await getEvent(db, other.id)).formMessage).toBe("");
    });

    it("starts out empty, and is never null", async () => {
      await insertEvent(db);

      const { rows } = await client.query("select form_message from event");

      expect(rows).toEqual([{ form_message: "" }]);
      await expect(
        client.query("update event set form_message = null")
      ).rejects.toThrow();
    });

    it("is left alone when the settings are saved", async () => {
      const { id } = await insertEvent(db, { formMessage: "Welcome!" });

      const updated = await updateEvent(db, id, {
        ...eventSettings,
        name: "Renamed",
      });

      expect(updated).toMatchObject({
        formMessage: "Welcome!",
        name: "Renamed",
      });
    });
  });

  describe("openEvent and closeEvent", () => {
    it("takes the event lock, so a booking in progress finishes first", async () => {
      const { id } = await insertEvent(db, { status: "open" });
      await addAvailableMember(id);

      expect(await takesEventLock(db, id, (tx) => closeEvent(tx, id))).toBe(
        true
      );
      expect(await takesEventLock(db, id, (tx) => openEvent(tx, id))).toBe(
        true
      );
    });

    it("opens a draft, closes it, then opens it again", async () => {
      const { id } = await createEvent(db, alice, eventSettings);
      await addAvailableMember(id);

      expect((await openEvent(db, id)).status).toBe("open");
      expect((await closeEvent(db, id)).status).toBe("closed");
      expect((await openEvent(db, id)).status).toBe("open");
    });

    it.each(["organiser", "host"] as const)(
      "opens when the only availability is a member's who is %s",
      async (role) => {
        const { id } = await insertEvent(db);
        await addAvailableMember(id, { role });

        expect((await openEvent(db, id)).status).toBe("open");
      }
    );

    it.each(["draft", "closed"] as const)(
      "refuses to open a %s event when nobody has set availability",
      async (status) => {
        const { id } = await insertEvent(db, { status });
        await insertMember(db, {
          eventId: id,
          user: alice,
          role: "organiser",
          status: "active",
        });
        await insertMember(db, {
          eventId: id,
          user: bob,
          role: "host",
          status: "active",
        });

        await expect(openEvent(db, id)).rejects.toMatchObject(
          NEEDS_AVAILABILITY
        );
        expect((await getEvent(db, id)).status).toBe(status);
      }
    );

    const doesNotCount: [
      string,
      (created: Event, other: Event) => Promise<unknown>,
    ][] = [
      [
        "a room's",
        async ({ id }) => {
          const room = await insertRoom(db, id, "Room 1");
          await insertBlock(db, { eventId: id, roomId: room.id, ...HOURS });
        },
      ],
      [
        "an invited member's",
        ({ id }) => addAvailableMember(id, { status: "invited" }),
      ],
      [
        "a removed member's",
        ({ id }) => addAvailableMember(id, { status: "removed" }),
      ],
      [
        "another event's member's",
        (_created, { id }) => addAvailableMember(id),
      ],
    ];

    it.each(doesNotCount)(
      "refuses to open when the only availability is %s",
      async (_whose, addAvailability) => {
        const created = await createEvent(db, alice, eventSettings);
        const other = await insertEvent(db);
        await addAvailability(created, other);

        await expect(openEvent(db, created.id)).rejects.toMatchObject(
          NEEDS_AVAILABILITY
        );
        expect((await getEvent(db, created.id)).status).toBe("draft");
      }
    );

    it("checks availability once it holds the event lock", async () => {
      const { id } = await insertEvent(db);
      const member = await addAvailableMember(id);
      changeMemberAsLockIsTaken(client, id, {
        memberId: member.id,
        set: "status = 'removed'",
      });

      await expect(openEvent(db, id)).rejects.toMatchObject(NEEDS_AVAILABILITY);
    });

    it.each([true, false])(
      "refuses to open an event that is already open (with availability: %s)",
      async (available) => {
        const { id } = await insertEvent(db, { status: "open" });
        if (available) {
          await addAvailableMember(id);
        }

        await expect(openEvent(db, id)).rejects.toMatchObject({
          code: "CONFLICT",
          message: "[event] Cannot change an event from open to open",
        });
      }
    );

    it("throws NOT_FOUND when opening an unknown event", async () => {
      await expect(openEvent(db, newId("evt"))).rejects.toMatchObject({
        code: "NOT_FOUND",
        message: "[event] Event not found",
      });
    });

    it("keeps an open event open when its availability goes, and still closes it", async () => {
      const { id } = await insertEvent(db);
      await addAvailableMember(id);
      await openEvent(db, id);

      await db.delete(memberAvailability);

      expect((await getEvent(db, id)).status).toBe("open");
      expect((await closeEvent(db, id)).status).toBe("closed");
    });

    it.each(["draft", "closed"] as const)(
      "refuses to close an event that is %s",
      async (status) => {
        const { id } = await insertEvent(db, { status });

        await expect(closeEvent(db, id)).rejects.toMatchObject({
          code: "CONFLICT",
        });
      }
    );
  });

  describe("deleteEvent", () => {
    it("deletes the event and its rows", async () => {
      const { id } = await createEvent(db, alice, eventSettings);
      await db.insert(team).values({ eventId: id, name: "Tech" });

      await deleteEvent(db, id);

      expect(await db.query.event.findMany()).toEqual([]);
      expect(await db.query.eventMember.findMany()).toEqual([]);
      expect(await db.query.team.findMany()).toEqual([]);
    });
  });

  describe("getPublicEvent", () => {
    it.each(["open", "closed"] as const)(
      "returns only public fields of an event that is %s",
      async (status) => {
        const created = await insertEvent(db, {
          status,
          maxTeams: 2,
          changeScope: "times_only",
          allowedEmails: ["@u.nus.edu"],
          formMessage: "Welcome!\nBring ID.",
          startTime: "09:30",
          endTime: "17:00",
          thankYouMessage: "Thanks!",
        });
        const tech = await insertTeam(db, created.id, "Tech");

        expect(await getPublicEvent(db, created.publicSlug)).toEqual({
          name: created.name,
          publicSlug: created.publicSlug,
          slotMinutes: created.slotMinutes,
          mode: created.mode,
          format: created.format,
          access: created.access,
          maxTeams: 2,
          timeZone: created.timeZone,
          startsOn: created.startsOn,
          endsOn: created.endsOn,
          bulkDeadline: null,
          allowLateChanges: false,
          changeScope: "times_only",
          formMessage: "Welcome!\nBring ID.",
          startTime: "09:30",
          endTime: "17:00",
          thankYouMessage: "Thanks!",
          status,
          teams: [{ id: tech.id, name: "Tech" }],
          form: [],
          verifyEmail: true,
        });
      }
    );

    it("lists its teams oldest first, then by ID", async () => {
      const created = await insertEvent(db, { status: "open" });
      const [lowId = "", highId = ""] = [newId("team"), newId("team")].sort();
      const first = new Date("2026-12-01T00:00:00Z");
      const later = new Date("2026-12-02T00:00:00Z");
      await db.insert(team).values(
        [
          { id: highId, name: "Business", createdAt: later },
          { id: lowId, name: "Design", createdAt: later },
          { name: "Tech", createdAt: first },
        ].map((values) => ({ ...values, eventId: created.id }))
      );

      const { teams } = await getPublicEvent(db, created.publicSlug);

      expect(teams.map(({ name }) => name)).toEqual([
        "Tech",
        "Design",
        "Business",
      ]);
    });

    it.each([
      ["neither is set", { verifyEmail: false, allowedEmails: [] }, false],
      ["it is switched on", { verifyEmail: true, allowedEmails: [] }, true],
      [
        "only certain emails are allowed, even when stored as off",
        { verifyEmail: false, allowedEmails: ["gina@example.com"] },
        true,
      ],
    ])(
      "says whether emails must be verified when %s",
      async (_case, rules, required) => {
        const created = await insertEvent(db, { status: "open", ...rules });

        const found = await getPublicEvent(db, created.publicSlug);

        expect(found.verifyEmail).toBe(required);
      }
    );

    it("says whether guests can change their times after the deadline", async () => {
      const created = await insertEvent(db, { status: "open" });
      await setLateChanges(db, true);

      expect(await getPublicEvent(db, created.publicSlug)).toMatchObject({
        allowLateChanges: true,
      });
    });

    it.each([
      ["open to anyone, unverified", {}, "nothing"],
      ["open with verified emails", { verifyEmail: true }, "times_and_answers"],
      [
        "open to certain emails only",
        { allowedEmails: ["gina@example.com"] },
        "times_and_answers",
      ],
      [
        "by invitation only, for times only",
        { access: "invite_only", changeScope: "times_only" },
        "times_only",
      ],
      [
        "by invitation only, for nothing",
        { access: "invite_only", changeScope: "nothing" },
        "nothing",
      ],
    ] as const)(
      "says what guests can really change when it is %s",
      async (_case, rules, changeScope) => {
        const created = await insertEvent(db, {
          status: "open",
          ...rules,
          allowedEmails:
            "allowedEmails" in rules ? [...rules.allowedEmails] : [],
        });

        expect(await getPublicEvent(db, created.publicSlug)).toMatchObject({
          changeScope,
        });
      }
    );

    it("says a draft event is not published, without its details", async () => {
      const created = await insertEvent(db);

      await expect(
        getPublicEvent(db, created.publicSlug)
      ).rejects.toMatchObject({
        code: "FORBIDDEN",
        message: "[event] This event isn't published yet",
      });
    });

    it("throws NOT_FOUND for an unknown slug", async () => {
      await expect(getPublicEvent(db, "nosuchslug")).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
    });
  });
});
