import type { Database } from "@bmc/db";
import { event } from "@bmc/db/schema/event";
import { call } from "@orpc/server";
import { beforeEach, describe, expect, it } from "vitest";

import { appRouter } from "../../src/router";
import type { TestUser } from "../helpers/db";
import {
  contextFor,
  createTestDb,
  createUser,
  insertGuest,
  refusing,
} from "../helpers/db";
import {
  emailsSent,
  interviewsAt,
  setChangeScope,
  setUpBookableEvent,
  slot,
  submitAs,
} from "../helpers/guest";

const SENTENCE_END = /[.\n]/u;
const CHANGE = /\bchang/iu;
const NEGATED = /\b(?:not|cannot|can't)\b/iu;

describe("guest controller", () => {
  let db: Database;
  let alice: TestUser;
  let eventId: string;
  let slug: string;
  let techId: string;

  beforeEach(async () => {
    db = await createTestDb();
    ({ alice, eventId, slug, techId } = await setUpBookableEvent(db));
  });

  describe("list", () => {
    it("hides the event from someone who is not a member", async () => {
      const bob = await createUser(db, "bob");

      await expect(
        call(
          appRouter.guest.list,
          { eventId },
          { context: contextFor(db, bob) }
        )
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });

    it("lists the event's guests for an organiser", async () => {
      await submitAs(db, {
        slug,
        email: "gina@example.com",
        teamIds: [techId],
        times: interviewsAt(slot("01:00")),
      });

      const guests = await call(
        appRouter.guest.list,
        { eventId },
        { context: contextFor(db, alice) }
      );

      expect(guests.map(({ email }) => email)).toEqual(["gina@example.com"]);
    });

    it("says when each guest was created", async () => {
      const createdAt = new Date("2026-12-20T17:30:00Z");
      await insertGuest(db, { eventId, createdAt });

      const guests = await call(
        appRouter.guest.list,
        { eventId },
        { context: contextFor(db, alice) }
      );

      expect(guests.map((listed) => listed.createdAt)).toEqual([createdAt]);
    });
  });

  describe("invite", () => {
    it("is limited by the inviting user", async () => {
      const keys: string[] = [];

      await expect(
        call(
          appRouter.guest.invite,
          { eventId, name: "Gina", email: "gina@example.com" },
          {
            context: contextFor(db, alice, {
              inviteLimits: { byUser: refusing(keys) },
            }),
          }
        )
      ).rejects.toMatchObject({ code: "TOO_MANY_REQUESTS" });
      expect(keys).toEqual([alice.id]);
      expect(await db.query.guest.findMany()).toEqual([]);
    });

    it("offers changes to a booking only when the event allows them", async () => {
      // The sentences of the last invitation that say the guest can change something.
      const offersIn = async (email: string) => {
        await call(
          appRouter.guest.invite,
          { eventId, email },
          { context: contextFor(db, alice) }
        );
        const sent = (await emailsSent(db)).find(({ to }) => to === email);

        return sent?.text
          .split(SENTENCE_END)
          .filter((one) => CHANGE.test(one) && !NEGATED.test(one));
      };
      await db.update(event).set({ access: "invite_only" });

      expect(await offersIn("gina@example.com")).toHaveLength(1);

      await setChangeScope(db, "nothing");

      expect(await offersIn("hugo@example.com")).toEqual([]);
    });

    it("needs only an email, leaving the name empty until the guest gives it", async () => {
      const invited = await call(
        appRouter.guest.invite,
        { eventId, email: "gina@example.com" },
        { context: contextFor(db, alice) }
      );

      expect(invited).toMatchObject({
        email: "gina@example.com",
        name: "",
        status: "invited",
      });
      expect(await db.query.guest.findMany()).toMatchObject([
        { email: "gina@example.com", name: "" },
      ]);
    });
  });
});
