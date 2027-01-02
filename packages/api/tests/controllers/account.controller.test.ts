import type { Database } from "@bmc/db";
import { newId } from "@bmc/db/lib/id";
import { user } from "@bmc/db/schema/auth";
import type { ConnectorKind } from "@bmc/models/connector";
import type { PGlite } from "@electric-sql/pglite";
import { call } from "@orpc/server";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import type { Context } from "../../src/context";
import { appRouter } from "../../src/router";
import type { TestUser } from "../helpers/db";
import {
  contextFor,
  createTestDbWithClient,
  createUser,
  everythingIn,
  idTokenWith,
  insertAccount,
  insertCalendarEvent,
  insertConnection,
  insertEvent,
  insertMeeting,
  insertMember,
  signInAs,
} from "../helpers/db";

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

const SIGN_IN_AGAIN = {
  code: "PRECONDITION_FAILED",
  message: "[account] Sign in again to do this",
};
const LOGIN_NOT_FOUND = {
  code: "NOT_FOUND",
  message: "[account] Login not found",
};
const VERIFY_FIRST = {
  code: "CONFLICT",
  message: "[account] Verify your email first, or you couldn't sign in again",
};

describe("account procedures", () => {
  let client: PGlite;
  let db: Database;
  let alice: TestUser;
  let bob: TestUser;

  const login = async (
    providerId: string,
    { email, linked, owner = bob }: LoginOptions = {}
  ): Promise<string> =>
    (
      await insertAccount(db, {
        providerId,
        scope: null,
        user: owner,
        createdAt: linked === undefined ? undefined : new Date(linked),
        idToken: email === undefined ? undefined : idTokenWith({ email }),
      })
    ).id;

  interface LoginOptions {
    email?: string;
    linked?: string;
    owner?: TestUser;
  }

  const verify = async () => {
    await db
      .update(user)
      .set({ emailVerified: true })
      .where(eq(user.id, bob.id));
  };

  const loginsOf = async (context: Context) =>
    await call(appRouter.account.logins, undefined, { context });

  const deletionOf = async (context: Context) =>
    await call(appRouter.account.deletion, undefined, { context });

  const unlink = async (accountId: string, context: Context) =>
    await call(appRouter.account.unlink, { accountId }, { context });

  const accountIds = async () =>
    (
      await db.query.account.findMany({
        columns: { id: true },
        orderBy: { id: "asc" },
      })
    ).map(({ id }) => id);

  const connected = async () =>
    (
      await db.query.eventConnection.findMany({
        columns: { accountId: true, eventId: true, kind: true },
        orderBy: { id: "asc" },
      })
    ).map(({ accountId, eventId, kind }) => ({ accountId, eventId, kind }));

  const expectRefused = async (act: () => Promise<unknown>, error: object) => {
    const before = await everythingIn(client);

    await expect(act()).rejects.toMatchObject(error);

    expect(await everythingIn(client)).toEqual(before);
  };

  beforeEach(async () => {
    ({ client, db } = await createTestDbWithClient());
    alice = await createUser(db, "alice");
    bob = await createUser(db, "bob");
  });

  it.each<[string, (context: Context) => Promise<unknown>]>([
    ["logins", (context) => loginsOf(context)],
    ["unlink", (context) => unlink(newId("acc"), context)],
    ["deletion", (context) => deletionOf(context)],
    [
      "delete",
      (context) =>
        call(appRouter.account.delete, { email: bob.email }, { context }),
    ],
  ])("%s needs somebody signed in", async (_name, act) => {
    await expectRefused(() => act(contextFor(db, null)), {
      code: "UNAUTHORIZED",
    });
  });

  describe("recentSignIn", () => {
    const read = async (context: Context) => [
      (await loginsOf(context)).recentSignIn,
      (await deletionOf(context)).recentSignIn,
    ];

    it("is true until 24 hours after signing in", async () => {
      const almostADayAgo = new Date(Date.now() - DAY_MS + 5 * MINUTE_MS);

      expect(await read(await signInAs(db, bob))).toEqual([true, true]);
      expect(await read(await signInAs(db, bob, almostADayAgo))).toEqual([
        true,
        true,
      ]);
    });

    it("is false after that, even with a newer session elsewhere", async () => {
      const old = await signInAs(
        db,
        bob,
        new Date(Date.now() - DAY_MS - MINUTE_MS)
      );
      await signInAs(db, bob);

      expect(await read(old)).toEqual([false, false]);
    });

    it("is false for a session that only the cookie still holds", async () => {
      expect(await read(contextFor(db, bob))).toEqual([false, false]);
    });
  });

  describe("logins", () => {
    it("lists the caller's Google and Microsoft logins, oldest linked first, and no password", async () => {
      await verify();
      const microsoft = await insertAccount(db, {
        providerId: "microsoft",
        scope: null,
        user: bob,
        createdAt: new Date("2026-03-01T00:00:00Z"),
        idToken: idTokenWith({ preferred_username: "bob@contoso.com" }),
      });
      const newer = await login("google", {
        email: "bob.work@gmail.com",
        linked: "2026-02-01T00:00:00Z",
      });
      await login("credential", { linked: "2025-01-01T00:00:00Z" });
      const older = await login("google", { linked: "2026-01-01T00:00:00Z" });
      await login("google", { email: "alice@gmail.com", owner: alice });

      expect((await loginsOf(await signInAs(db, bob))).logins).toEqual([
        {
          id: older,
          provider: "google",
          email: null,
          canUnlink: true,
          events: [],
        },
        {
          id: newer,
          provider: "google",
          email: "bob.work@gmail.com",
          canUnlink: true,
          events: [],
        },
        {
          id: microsoft.id,
          provider: "microsoft",
          email: "bob@contoso.com",
          canUnlink: true,
          events: [],
        },
      ]);
    });

    it("names the events each login connects, newest first, even ones the person has left", async () => {
      const [robotics, archery] = [
        await insertEvent(db, {
          name: "Robotics",
          createdAt: new Date("2026-12-02T00:00:00Z"),
        }),
        await insertEvent(db, {
          name: "Archery",
          createdAt: new Date("2026-12-01T00:00:00Z"),
          status: "closed",
        }),
      ];
      await insertMember(db, {
        eventId: archery.id,
        user: bob,
        role: "organiser",
        status: "removed",
      });
      const first = await login("google", { linked: "2026-01-01T00:00:00Z" });
      const second = await login("google", { linked: "2026-02-01T00:00:00Z" });
      const hers = await login("microsoft", { owner: alice });
      const link = async (
        accountId: string,
        eventId: string,
        kind: ConnectorKind
      ) => await insertConnection(db, { accountId, eventId, kind });
      await link(first, robotics.id, "google-meet");
      await link(first, robotics.id, "google-calendar");
      await link(second, robotics.id, "google-sheets");
      await link(first, archery.id, "google-calendar");
      await link(hers, robotics.id, "outlook-calendar");

      const { logins } = await loginsOf(await signInAs(db, bob));

      expect(
        logins.map(({ events, id }) => ({
          id,
          events: events.map(({ connections, ...event }) => ({
            ...event,
            connections: connections.toSorted(),
          })),
        }))
      ).toEqual([
        {
          id: first,
          events: [
            {
              id: robotics.id,
              name: "Robotics",
              connections: ["google-calendar", "google-meet"],
            },
            {
              id: archery.id,
              name: "Archery",
              connections: ["google-calendar"],
            },
          ],
        },
        {
          id: second,
          events: [
            {
              id: robotics.id,
              name: "Robotics",
              connections: ["google-sheets"],
            },
          ],
        },
      ]);
    });

    it("never returns a token", async () => {
      const idToken = idTokenWith({ email: "bob@gmail.com" });
      await insertAccount(db, {
        providerId: "google",
        scope: null,
        user: bob,
        accessToken: "secret-access",
        refreshToken: "secret-refresh",
        idToken,
      });

      const answer = JSON.stringify(await loginsOf(await signInAs(db, bob)));

      expect(answer).toContain("bob@gmail.com");
      expect(answer).not.toContain("secret-access");
      expect(answer).not.toContain("secret-refresh");
      expect(answer).not.toContain(idToken);
    });

    it.each([
      { verified: true, held: ["google"], canUnlink: [true] },
      { verified: false, held: ["google"], canUnlink: [false] },
      { verified: false, held: ["google", "credential"], canUnlink: [false] },
      { verified: false, held: ["google", "google"], canUnlink: [true, true] },
      {
        verified: false,
        held: ["google", "microsoft"],
        canUnlink: [true, true],
      },
    ])(
      "gives canUnlink $canUnlink for $held with email verified: $verified",
      async ({ canUnlink, held, verified }) => {
        if (verified) {
          await verify();
        }
        for (const providerId of held) {
          // biome-ignore lint/performance/noAwaitInLoops: one connection, a few rows.
          await login(providerId);
        }
        // Somebody else's is no way in for Bob.
        await login("google", { owner: alice });

        const { logins } = await loginsOf(await signInAs(db, bob));

        expect(logins.map((one) => one.canUnlink)).toEqual(canUnlink);
      }
    );
  });

  describe("unlink", () => {
    it("deletes that login with its connections, and nothing else", async () => {
      const { id: eventId } = await insertEvent(db);
      const host = await insertMember(db, {
        eventId,
        user: bob,
        role: "organiser",
        status: "active",
      });
      const google = await login("google");
      const microsoft = await login("microsoft");
      const hers = await login("google", { owner: alice });
      await insertConnection(db, {
        accountId: google,
        eventId,
        kind: "google-calendar",
      });
      await insertConnection(db, {
        accountId: microsoft,
        eventId,
        kind: "outlook-calendar",
      });
      await insertConnection(db, {
        accountId: hers,
        eventId,
        kind: "google-sheets",
      });
      const meeting = await insertMeeting(db, {
        eventId,
        startsAt: "2099-01-11T01:00:00Z",
        endsAt: "2099-01-11T01:30:00Z",
        status: "sent",
        hosts: [host],
        meetUrl: "https://meet.google.com/abc-mnop-xyz",
      });
      await insertCalendarEvent(db, {
        eventId: "on-google",
        kind: "google-calendar",
        meetingId: meeting.id,
      });
      const context = await signInAs(db, bob);
      const before = await everythingIn(client);

      expect(await unlink(google, context)).toBeUndefined();

      expect(await accountIds()).toEqual([microsoft, hers].toSorted());
      expect(await connected()).toEqual([
        { accountId: microsoft, eventId, kind: "outlook-calendar" },
        { accountId: hers, eventId, kind: "google-sheets" },
      ]);
      const after = await everythingIn(client);
      for (const table of [
        "user",
        "session",
        "event",
        "event_member",
        "meeting",
        "meeting_host",
        "meeting_calendar_event",
      ]) {
        expect(after[table]).toEqual(before[table]);
      }
    });

    it("lets somebody verified unlink their only login", async () => {
      await verify();
      const google = await login("google");

      await unlink(google, await signInAs(db, bob));

      expect(await accountIds()).toEqual([]);
    });

    it.each<[string, () => Promise<string>]>([
      ["somebody else's login", () => login("google", { owner: alice })],
      ["an unknown login", () => Promise.resolve(newId("acc"))],
      ["a stored password", () => login("credential")],
    ])("cannot find %s", async (_case, target) => {
      await verify();
      await login("google");
      const accountId = await target();
      const context = await signInAs(db, bob);

      await expectRefused(() => unlink(accountId, context), LOGIN_NOT_FOUND);
    });

    it.each([
      { also: "nothing else", extra: [] },
      { also: "only a password", extra: ["credential"] },
    ])(
      "refuses the last login of somebody unverified with $also",
      async ({ extra }) => {
        const google = await login("google");
        await Promise.all(extra.map((providerId) => login(providerId)));
        const context = await signInAs(db, bob);

        await expectRefused(() => unlink(google, context), VERIFY_FIRST);
      }
    );

    it("leaves somebody unverified one login when both are unlinked at once", async () => {
      const both = [await login("google"), await login("microsoft")];
      const context = await signInAs(db, bob);

      const results = await Promise.allSettled(
        both.map((accountId) => unlink(accountId, context))
      );

      expect(results.map(({ status }) => status).toSorted()).toEqual([
        "fulfilled",
        "rejected",
      ]);
      expect(results.find(({ status }) => status === "rejected")).toMatchObject(
        { reason: VERIFY_FIRST }
      );
      expect(await accountIds()).toHaveLength(1);
    });

    it.each<[string, () => Promise<Context>]>([
      [
        "24 hours old",
        () => signInAs(db, bob, new Date(Date.now() - DAY_MS - MINUTE_MS)),
      ],
      ["gone from the database", () => Promise.resolve(contextFor(db, bob))],
    ])("refuses a session that is %s", async (_case, signIn) => {
      await verify();
      const google = await login("google");
      const context = await signIn();

      await expectRefused(() => unlink(google, context), SIGN_IN_AGAIN);
    });
  });

  describe("deletion", () => {
    let joined = 0;

    // Each event is a day newer than the one before it.
    const join = async (
      name: string,
      member: {
        role: "host" | "organiser";
        status: "active" | "invited" | "removed";
      },
      eventStatus: "closed" | "draft" | "open" = "open"
    ) => {
      joined += 1;
      const { id } = await insertEvent(db, {
        name,
        createdAt: new Date(Date.UTC(2026, 11, joined)),
        status: eventStatus,
      });
      await insertMember(db, { eventId: id, user: bob, ...member });

      return { id, name };
    };

    const addAlice = async (
      eventId: string,
      role: "host" | "organiser",
      status: "active" | "invited" | "removed"
    ) => {
      await insertMember(db, { eventId, user: alice, role, status });
    };

    const organiser = { role: "organiser", status: "active" } as const;

    it("lists nothing for somebody on no event", async () => {
      await insertEvent(db);

      expect(await deletionOf(await signInAs(db, bob))).toEqual({
        recentSignIn: true,
        soleOrganiserOf: [],
        leaves: [],
      });
    });

    it("lists events of any status that nobody else actively organises, newest first", async () => {
      const open = await join("Drama", organiser);
      const draft = await join("Chess", organiser, "draft");
      const closed = await join("Archery", organiser, "closed");
      const invited = await join("Band", organiser);
      await addAlice(open.id, "host", "active");
      await addAlice(draft.id, "organiser", "removed");
      await addAlice(invited.id, "organiser", "invited");

      const found = await deletionOf(await signInAs(db, bob));

      expect(found.soleOrganiserOf).toEqual([invited, closed, draft, open]);
      expect(found.leaves).toEqual([]);
    });

    it("lists the other events the caller is active in, newest first", async () => {
      const shared = await join("Archery", organiser);
      const hosted = await join("Fencing", { role: "host", status: "active" });
      await addAlice(shared.id, "organiser", "active");
      await addAlice(hosted.id, "organiser", "active");
      const removed = await join("Golf", {
        role: "organiser",
        status: "removed",
      });
      const invited = await join("Judo", {
        role: "organiser",
        status: "invited",
      });
      await addAlice(removed.id, "organiser", "active");
      await addAlice(invited.id, "organiser", "active");

      const found = await deletionOf(await signInAs(db, bob));

      expect(found.soleOrganiserOf).toEqual([]);
      expect(found.leaves).toEqual([hosted, shared]);
    });
  });
});
