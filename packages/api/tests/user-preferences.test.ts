import { createAuth } from "@bmc/auth";
import type { Database } from "@bmc/db";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AUTH_CONFIG, cookiesOf, signInByCode } from "./helpers/auth";
import { recordingEmails } from "./helpers/auth-emails";
import { createTestDb, idTokenWith } from "./helpers/db";

const WEB = "http://localhost:3001";
const SERVER = "http://localhost:3000";
const ALICE = { email: "alice@example.com", name: "Alice" };
const BOB = { email: "bob@example.com", name: "Bob" };

const DEFAULTS = { dateFormat: "dmy", timeFormat: "24h", weekStart: "monday" };
const CHOSEN = { dateFormat: "ymd", timeFormat: "12h", weekStart: "sunday" };

const fetchMock = vi.fn<typeof globalThis.fetch>();

const setUp = async () => {
  const db = await createTestDb();
  const auth = createAuth(AUTH_CONFIG, db, recordingEmails());

  const post = async (path: string, body: object, cookie = "") =>
    await auth.handler(
      new Request(`${SERVER}/api/auth${path}`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: WEB, cookie },
        body: JSON.stringify(body),
      })
    );

  // The user as the web app sees them: from the signed cookie, or read again from the database.
  const sessionUser = async (cookie: string, disableCookieCache = false) =>
    (
      await auth.api.getSession({
        headers: new Headers({ cookie }),
        query: { disableCookieCache },
      })
    )?.user;

  // To the provider and back, with these claims in the profile it sends.
  const signInWith = async (
    provider: "google" | "microsoft",
    claims: object
  ) => {
    fetchMock.mockImplementation(() =>
      Promise.resolve(
        Response.json({
          access_token: "access",
          expires_in: 3600,
          id_token: idTokenWith(claims),
          refresh_token: "refresh",
          scope: "openid email profile",
          token_type: "Bearer",
        })
      )
    );
    const started = await post("/sign-in/social", {
      provider,
      callbackURL: `${WEB}/events`,
    });
    const { url } = (await started.json()) as { url: string };
    const back = new URL(`/api/auth/callback/${provider}`, SERVER);
    back.search = new URLSearchParams({
      code: "code",
      state: new URL(url).searchParams.get("state") ?? "",
    }).toString();
    const response = await auth.handler(
      new Request(back, { headers: { cookie: cookiesOf(started.headers) } })
    );

    return cookiesOf(response.headers);
  };

  return { db, post, sessionUser, signInWith };
};

const storedUser = async (db: Database, email: string) =>
  await db.query.user.findFirst({ where: { email } });

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("a new user's preferences", () => {
  it("are the defaults after an emailed code", async () => {
    const { db, sessionUser } = await setUp();

    const cookie = cookiesOf(await signInByCode(db, ALICE));

    expect(await sessionUser(cookie)).toMatchObject(DEFAULTS);
    expect(await storedUser(db, ALICE.email)).toMatchObject(DEFAULTS);
  });

  it.each(["google", "microsoft"] as const)(
    "are the defaults after %s, whatever its profile says",
    async (provider) => {
      const { post, sessionUser, signInWith } = await setUp();
      const claims = {
        ...ALICE,
        email_verified: true,
        oid: "person-1",
        sub: "person-1",
        tid: "tenant-1",
        ...CHOSEN,
        date_format: "ymd",
        time_format: "12h",
        week_start: "sunday",
      };

      const cookie = await signInWith(provider, claims);

      expect(await sessionUser(cookie)).toMatchObject({
        email: ALICE.email,
        ...DEFAULTS,
      });

      // Nor does signing in again put them back.
      await post("/update-user", { dateFormat: "mdy" }, cookie);
      const again = await signInWith(provider, claims);

      expect(await sessionUser(again)).toMatchObject({
        ...DEFAULTS,
        dateFormat: "mdy",
      });
    }
  );
});

describe("saving preferences", () => {
  it.each([
    { dateFormat: "mdy" },
    { dateFormat: "ymd" },
    { timeFormat: "12h" },
    { weekStart: "sunday" },
    CHOSEN,
  ])("stores %o for the signed-in user only", async (saved) => {
    const { db, post, sessionUser } = await setUp();
    await signInByCode(db, BOB);
    const cookie = cookiesOf(await signInByCode(db, ALICE));

    const response = await post("/update-user", saved, cookie);

    expect(response.status).toBe(200);
    const expected = { ...DEFAULTS, ...saved };
    expect(await sessionUser(cookiesOf(response.headers))).toMatchObject(
      expected
    );
    expect(await sessionUser(cookie, true)).toMatchObject(expected);
    expect(await storedUser(db, ALICE.email)).toMatchObject({
      name: "Alice",
      ...expected,
    });
    expect(await storedUser(db, BOB.email)).toMatchObject(DEFAULTS);
  });

  it("can go back to a default", async () => {
    const { db, post } = await setUp();
    const cookie = cookiesOf(await signInByCode(db, ALICE));
    await post("/update-user", CHOSEN, cookie);

    await post("/update-user", { timeFormat: "24h" }, cookie);

    expect(await storedUser(db, ALICE.email)).toMatchObject({
      ...CHOSEN,
      timeFormat: "24h",
    });
  });

  it.each([
    { dateFormat: "dym" },
    { dateFormat: "DMY" },
    { timeFormat: "" },
    { timeFormat: 24 },
    { weekStart: "saturday" },
    { weekStart: null },
    { dateFormat: ["mdy"] },
    // One bad value refuses the good ones beside it too.
    { name: "Grace", dateFormat: "mdy", timeFormat: "13h" },
  ])("refuses %o and changes nothing", async (body) => {
    const { db, post } = await setUp();
    const cookie = cookiesOf(await signInByCode(db, ALICE));

    const response = await post("/update-user", body, cookie);

    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(response.status).toBeLessThan(500);
    expect(await storedUser(db, ALICE.email)).toMatchObject({
      name: "Alice",
      ...DEFAULTS,
    });
  });
});
