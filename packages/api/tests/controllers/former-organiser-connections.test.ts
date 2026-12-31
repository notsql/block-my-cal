import type { Database } from "@bmc/db";
import { eventMember } from "@bmc/db/schema/event-member";
import type { ConnectorKind, ConnectorSettings } from "@bmc/models/connector";
import { call } from "@orpc/server";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { hashToken } from "../../src/lib/token";
import { appRouter } from "../../src/router";
import type { TestUser } from "../helpers/db";
import {
  contextFor,
  createTestDb,
  createUser,
  idTokenWith,
  insertAccount,
  insertConnection,
  insertEvent,
  insertGuest,
  insertMeeting,
  insertMember,
} from "../helpers/db";
import { emailsSent } from "../helpers/guest";

const GOOGLE_SCOPE = "https://www.googleapis.com/auth/calendar.events";
const TOKEN = "guest-token";
// As linking leaves them when no file was picked.
const SETTINGS: Partial<
  Record<ConnectorKind, ConnectorSettings[ConnectorKind]>
> = {
  "google-sheets": { spreadsheetId: null, tabId: null, responsesTabId: null },
  "microsoft-excel": {
    workbookId: null,
    worksheetId: null,
    responsesWorksheetId: null,
    webUrl: null,
  },
};
// What accepting queues while a calendar, Google Meet and a sheet are connected.
const LINKED_JOBS = ["calendar.upsert", "sheet.sync", "video.create"];

// Alice and Bob both organise the event, which Alice has connected to her logins.
describe("connections of somebody whose place on the event changes", () => {
  let db: Database;
  let alice: TestUser;
  let bob: TestUser;
  let aliceId: string;
  let bobId: string;
  let eventId: string;
  let otherEventId: string;
  let google: string;
  let secondGoogle: string;
  let microsoft: string;
  let bobs: string;

  const addOrganiser = async (user: TestUser, to = eventId) =>
    (
      await insertMember(db, {
        eventId: to,
        user,
        role: "organiser",
        status: "active",
      })
    ).id;

  const login = async (user: TestUser, providerId: "google" | "microsoft") =>
    (
      await insertAccount(db, {
        providerId,
        scope: GOOGLE_SCOPE,
        user,
        idToken: idTokenWith({ email: `${user.name}@work.example` }),
      })
    ).id;

  const connect = async (
    accountId: string,
    kind: ConnectorKind,
    to = eventId
  ) => {
    await insertConnection(db, {
      accountId,
      eventId: to,
      kind,
      settings: SETTINGS[kind],
    });
  };

  const connected = async () =>
    (
      await db.query.eventConnection.findMany({
        columns: { accountId: true, eventId: true, kind: true },
      })
    ).toSorted((a, b) => a.kind.localeCompare(b.kind));

  const remove = async (caller: TestUser, memberId: string) =>
    await call(
      appRouter.eventMember.remove,
      { eventId, memberId },
      { context: contextFor(db, caller) }
    );

  const setRole = async (
    caller: TestUser,
    memberId: string,
    role: "host" | "organiser"
  ) =>
    await call(
      appRouter.eventMember.setRole,
      { eventId, memberId, role },
      { context: contextFor(db, caller) }
    );

  const setAlice = async (place: {
    role?: "host" | "organiser";
    status?: "active" | "removed";
  }) => {
    await db.update(eventMember).set(place).where(eq(eventMember.id, aliceId));
  };

  const listedFor = async (user: TestUser) =>
    await call(
      appRouter.connection.list,
      { eventId },
      { context: contextFor(db, user) }
    );

  beforeEach(async () => {
    db = await createTestDb();
    alice = await createUser(db, "alice");
    bob = await createUser(db, "bob");
    eventId = (await insertEvent(db, { video: "google_meet" })).id;
    otherEventId = (await insertEvent(db)).id;
    aliceId = await addOrganiser(alice);
    bobId = await addOrganiser(bob);
    await addOrganiser(alice, otherEventId);
    google = await login(alice, "google");
    secondGoogle = await login(alice, "google");
    microsoft = await login(alice, "microsoft");
    bobs = await login(bob, "google");
  });

  describe("when their place changes", () => {
    beforeEach(async () => {
      await connect(google, "google-calendar");
      await connect(secondGoogle, "google-sheets");
      await connect(microsoft, "outlook-calendar");
      await connect(microsoft, "microsoft-excel");
      await connect(microsoft, "microsoft-teams");
      await connect(bobs, "google-meet");
      await connect(google, "google-calendar", otherEventId);
    });

    it.each<["host" | "organiser", string, () => Promise<unknown>]>([
      ["organiser", "is removed", () => remove(bob, aliceId)],
      ["organiser", "leaves", () => remove(alice, aliceId)],
      ["host", "is removed", () => remove(bob, aliceId)],
      ["host", "leaves", () => remove(alice, aliceId)],
    ])(
      "drops all of the event's through any of their logins once the %s who linked them %s, and no others",
      async (role, _case, change) => {
        await setAlice({ role });

        await change();

        expect(await connected()).toEqual([
          {
            accountId: google,
            eventId: otherEventId,
            kind: "google-calendar",
          },
          { accountId: bobs, eventId, kind: "google-meet" },
        ]);
        expect(await db.query.account.findMany()).toHaveLength(4);
      }
    );

    it("keeps and still lists them once an organiser is made a host", async () => {
      const before = await connected();

      await setRole(bob, aliceId, "host");

      expect(await connected()).toEqual(before);
      expect(
        (await listedFor(alice)).map(({ kind }) => kind).toSorted()
      ).toEqual([
        "google-calendar",
        "google-meet",
        "google-sheets",
        "microsoft-excel",
        "microsoft-teams",
        "outlook-calendar",
      ]);
    });

    it("keeps them when the change is refused or leaves them an organiser", async () => {
      const before = await connected();

      await setRole(bob, aliceId, "organiser");
      expect(await connected()).toEqual(before);

      await db
        .update(eventMember)
        .set({ role: "host" })
        .where(eq(eventMember.id, bobId));
      await expect(remove(bob, aliceId)).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
      await expect(remove(alice, aliceId)).rejects.toMatchObject({
        code: "CONFLICT",
      });
      await expect(setRole(alice, aliceId, "host")).rejects.toMatchObject({
        code: "CONFLICT",
      });
      expect(await db.query.eventConnection.findMany()).toHaveLength(7);
    });
  });

  describe("when a guest accepts their meeting", () => {
    const accept = async () => {
      const guest = await insertGuest(db, {
        eventId,
        status: "sent",
        tokenHash: await hashToken(TOKEN),
      });
      await insertMeeting(db, {
        eventId,
        startsAt: "2099-01-11T01:00:00Z",
        endsAt: "2099-01-11T01:30:00Z",
        status: "sent",
        guestIds: [guest.id],
      });

      await call(
        appRouter.guestBooking.accept,
        { token: TOKEN },
        { context: contextFor(db, null) }
      );

      return guest;
    };

    const jobKinds = async () =>
      (await db.query.job.findMany()).map(({ kind }) => kind).toSorted();

    beforeEach(async () => {
      await connect(google, "google-calendar");
      await connect(google, "google-meet");
      await connect(google, "google-sheets");
    });

    it.each(["organiser", "host"] as const)(
      "uses those linked by an active %s",
      async (role) => {
        await setAlice({ role });

        await accept();

        expect(await jobKinds()).toEqual(LINKED_JOBS);
      }
    );

    // Rows left behind by changes made before connections went with them.
    it("counts those of a removed member as not connected: the guest is emailed, and nothing else is queued", async () => {
      await setAlice({ status: "removed" });

      const guest = await accept();

      expect(await jobKinds()).toEqual(["email.send"]);
      expect(await emailsSent(db)).toMatchObject([
        {
          to: guest.email,
          subject: "Meeting confirmed for Committee interviews",
        },
      ]);
    });

    it("does not list those of a removed member, which give way to another's", async () => {
      await setAlice({ status: "removed" });

      expect(await listedFor(bob)).toEqual([]);

      await call(
        appRouter.connection.link,
        { eventId, kind: "google-calendar" },
        { context: contextFor(db, bob) }
      );

      expect(await listedFor(bob)).toMatchObject([
        { accountEmail: "bob@work.example", kind: "google-calendar" },
      ]);
    });
  });
});
