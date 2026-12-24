import { createAuth } from "@bmc/auth";
import type { Database } from "@bmc/db";
import { user } from "@bmc/db/schema/auth";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  AUTH_CONFIG,
  cookiesOf,
  createPasswordUser,
  signInByCode,
} from "./helpers/auth";
import { recordingEmails } from "./helpers/auth-emails";
import { createTestDb, createUser, idTokenWith } from "./helpers/db";

const WEB = "http://localhost:3001";
const SERVER = "http://localhost:3000";
const EMAIL = "alice@example.com";
const LANDING = `${WEB}/events`;
const ERROR_URL = `${WEB}/login?redirect=%2Finvite%2Ftok_abc`;
const CALENDAR_SCOPE = "https://example.com/calendar";
const SESSION_COOKIE = /session_token=[^;]/u;

const PROVIDERS = ["google", "microsoft"] as const;
type Provider = (typeof PROVIDERS)[number];

// The same person at either provider: Google names them by `sub`, Microsoft by `oid`.
const PERSON = {
  sub: "person-1",
  oid: "person-1",
  tid: "tenant-1",
  name: "Alice",
  email: EMAIL,
  email_verified: true,
};

const fetchMock = vi.fn<typeof globalThis.fetch>();

// What the provider's token endpoint answers next. `label` tells one set of tokens from another.
const providerSends = (
  claims: object,
  { label = "first", scope = "openid email profile" } = {}
): string => {
  const idToken = idTokenWith({ ...claims, jti: label });
  fetchMock.mockImplementation(() =>
    Promise.resolve(
      Response.json({
        access_token: `${label}-access`,
        expires_in: label === "first" ? 3600 : 7200,
        id_token: idToken,
        refresh_token: `${label}-refresh`,
        scope,
        token_type: "Bearer",
      })
    )
  );

  return idToken;
};

const setUp = async () => {
  const db = await createTestDb();
  const emails = recordingEmails();
  const auth = createAuth(AUTH_CONFIG, db, emails);

  const post = async (path: string, body: object, cookie = "") =>
    await auth.handler(
      new Request(`${SERVER}/api/auth${path}`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: WEB, cookie },
        body: JSON.stringify(body),
      })
    );

  const callback = async (
    provider: Provider,
    params: Record<string, string>,
    cookie = ""
  ) => {
    const url = new URL(`/api/auth/callback/${provider}`, SERVER);
    url.search = new URLSearchParams(params).toString();

    return await auth.handler(new Request(url, { headers: { cookie } }));
  };

  // Follows a started flow to the provider and back.
  const comeBack = async (
    provider: Provider,
    started: Response,
    cookie = ""
  ) => {
    const { url } = (await started.json()) as { url: string };
    const state = new URL(url).searchParams.get("state") ?? "";

    return await callback(
      provider,
      { code: "code", state },
      `${cookie}; ${cookiesOf(started.headers)}`
    );
  };

  const signIn = async (provider: Provider) =>
    await comeBack(
      provider,
      await post("/sign-in/social", {
        provider,
        callbackURL: LANDING,
        errorCallbackURL: ERROR_URL,
      })
    );

  const link = async (provider: Provider, cookie: string) =>
    await comeBack(
      provider,
      await post(
        "/link-social",
        { provider, scopes: [CALENDAR_SCOPE], callbackURL: LANDING },
        cookie
      ),
      cookie
    );

  const signedInUser = async (response: Response) =>
    (
      await auth.api.getSession({
        headers: new Headers({ cookie: cookiesOf(response.headers) }),
      })
    )?.user;

  return { auth, callback, db, emails, link, post, signedInUser, signIn };
};

const storedTokens = async (db: Database, providerId: Provider) =>
  await db.query.account.findFirst({
    where: { providerId },
    columns: {
      accessToken: true,
      accessTokenExpiresAt: true,
      idToken: true,
      refreshToken: true,
      refreshTokenExpiresAt: true,
      scope: true,
    },
  });

const accountsIn = async (db: Database) =>
  await db.query.account.findMany({ orderBy: { id: "asc" } });

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe.each(PROVIDERS)("signing in with %s", (provider) => {
  it("gives a new visitor a user, a linked account and a session", async () => {
    const { db, signedInUser, signIn } = await setUp();
    providerSends(PERSON);

    const response = await signIn(provider);

    expect(response.headers.get("location")).toBe(LANDING);
    expect(await signedInUser(response)).toMatchObject({
      email: EMAIL,
      name: "Alice",
    });
    const users = await db.query.user.findMany();
    const accounts = await db.query.account.findMany();
    expect(users).toHaveLength(1);
    expect(accounts).toHaveLength(1);
    expect(accounts[0]).toMatchObject({
      accountId: "person-1",
      providerId: provider,
      userId: users[0]?.id,
    });
  });

  it("signs a returning visitor in to the same user", async () => {
    const { db, signedInUser, signIn } = await setUp();
    providerSends(PERSON);
    const first = await signedInUser(await signIn(provider));

    const response = await signIn(provider);

    expect(first).toBeDefined();
    expect(response.headers.get("location")).toBe(LANDING);
    expect((await signedInUser(response))?.id).toBe(first?.id);
    expect(await db.query.user.findMany()).toHaveLength(1);
    expect(await db.query.account.findMany()).toHaveLength(1);
  });

  // Anyone can put any address on a provider account of their own.
  it("refuses an address that belongs to a user who has not linked it", async () => {
    const { db, signIn } = await setUp();
    await createUser(db, "alice");
    await db.update(user).set({ emailVerified: true });
    providerSends(PERSON);

    const response = await signIn(provider);

    const location = new URL(response.headers.get("location") ?? "");
    expect(location.origin + location.pathname).toBe(`${WEB}/login`);
    expect(location.searchParams.get("redirect")).toBe("/invite/tok_abc");
    expect(location.searchParams.get("error")).toBe("account_not_linked");
    expect(cookiesOf(response.headers)).not.toMatch(SESSION_COOKIE);
    expect(await db.query.account.findMany()).toEqual([]);
    expect(await db.query.session.findMany()).toEqual([]);
  });

  // Connector jobs run on the stored tokens, which a plain sign-in would replace with weaker ones.
  it("leaves the tokens and scope of a linked account as they were", async () => {
    const { db, link, signedInUser, signIn } = await setUp();
    const cookie = cookiesOf(
      await signInByCode(db, { email: EMAIL, name: "Alice" })
    );
    providerSends(PERSON, { scope: `openid email ${CALENDAR_SCOPE}` });
    await link(provider, cookie);
    const linked = await storedTokens(db, provider);
    providerSends(PERSON, { label: "second" });

    const response = await signIn(provider);

    expect((await signedInUser(response))?.email).toBe(EMAIL);
    expect(linked?.scope).toContain(CALENDAR_SCOPE);
    expect(await storedTokens(db, provider)).toEqual(linked);
  });

  // They get no codes until the address is verified, so this is their only way in.
  it.each([
    { linked: "their sign-in address", email: EMAIL },
    { linked: "a different address", email: "alice@work.example.com" },
  ])(
    "signs an unverified user from before in to the same user when they linked $linked",
    async ({ email }) => {
      const { db, emails, link, post, signedInUser, signIn } = await setUp();
      const { cookie, user: before } = await createPasswordUser(db, {
        email: EMAIL,
        password: "correct-horse-battery",
      });
      providerSends({ ...PERSON, email });
      const linked = await link(provider, cookie);
      expect(linked.headers.get("location")).toBe(LANDING);
      const accounts = await accountsIn(db);
      expect(accounts.map(({ providerId }) => providerId).sort()).toEqual(
        ["credential", provider].sort()
      );

      await post("/email-otp/send-verification-otp", {
        email: EMAIL,
        type: "sign-in",
      });
      const response = await signIn(provider);

      expect(emails.sendUseUsualSignIn).toHaveBeenCalledExactlyOnceWith({
        to: EMAIL,
      });
      expect(emails.sendCode).not.toHaveBeenCalled();
      expect(response.headers.get("location")).toBe(LANDING);
      expect(await signedInUser(response)).toMatchObject({
        id: before.id,
        email: EMAIL,
      });
      expect(await accountsIn(db)).toEqual(accounts);
      expect(await db.query.user.findMany()).toHaveLength(1);
    }
  );

  it("updates the tokens and merges scopes when the person who signed up with it links it", async () => {
    const { auth, db, link, signIn } = await setUp();
    providerSends(PERSON);
    const signedUp = await signIn(provider);
    expect(signedUp.headers.get("location")).toBe(LANDING);
    const cookie = cookiesOf(signedUp.headers);
    const before = await storedTokens(db, provider);
    const idToken = providerSends(PERSON, {
      label: "second",
      scope: `openid ${CALENDAR_SCOPE}`,
    });

    const response = await link(provider, cookie);

    expect(response.headers.get("location")).toBe(LANDING);
    const accounts = await db.query.account.findMany();
    expect(accounts).toHaveLength(1);
    const after = await storedTokens(db, provider);
    expect(after?.idToken).toBe(idToken);
    expect(after?.refreshToken).not.toBe(before?.refreshToken);
    expect(after?.accessTokenExpiresAt?.getTime()).toBeGreaterThan(
      before?.accessTokenExpiresAt?.getTime() ?? Number.POSITIVE_INFINITY
    );
    expect(after?.scope?.split(",").sort()).toEqual(
      ["openid", "email", "profile", CALENDAR_SCOPE].sort()
    );
    const { accessToken } = await auth.api.getAccessToken({
      body: { accountId: accounts[0]?.id ?? "" },
      headers: new Headers({ cookie }),
    });
    expect(accessToken).toBe("second-access");
  });

  it.each([
    {
      name: "cuts a name over 100 characters to 100",
      claims: { name: "a".repeat(101) },
      expected: "a".repeat(100),
    },
    {
      name: "keeps a name of exactly 100 characters",
      claims: { name: "a".repeat(100) },
      expected: "a".repeat(100),
    },
    {
      name: "uses the start of the email when the name is missing",
      claims: { name: undefined },
      expected: "alice",
    },
    {
      name: "uses the start of the email when the name is blank",
      claims: { name: "   " },
      expected: "alice",
    },
    {
      name: "cuts the start of the email to 100 characters too",
      claims: { name: undefined, email: `${"b".repeat(120)}@example.com` },
      expected: "b".repeat(100),
    },
  ])("$name", async ({ claims, expected }) => {
    const { db, signIn } = await setUp();
    providerSends({ ...PERSON, ...claims });

    const response = await signIn(provider);

    expect(response.headers.get("location")).toBe(LANDING);
    const users = await db.query.user.findMany();
    expect(users.map(({ name }) => name)).toEqual([expected]);
  });

  it.each([
    { name: "has no state", params: { code: "code" } },
    {
      name: "has an unknown state",
      params: { code: "code", state: "unknown" },
    },
  ])(
    "returns to the web login page when the callback $name",
    async ({ params }) => {
      const { callback } = await setUp();

      const response = await callback(provider, params as { code: string });

      const location = new URL(response.headers.get("location") ?? "");
      expect(location.origin + location.pathname).toBe(`${WEB}/login`);
      expect(location.searchParams.get("error")).toBeTruthy();
    }
  );

  it("refuses a raw ID token", async () => {
    const { db, post } = await setUp();

    const response = await post("/sign-in/social", {
      provider,
      idToken: { token: idTokenWith(PERSON) },
    });

    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({
      code: "ID_TOKEN_NOT_SUPPORTED",
    });
    expect(await db.query.user.findMany()).toEqual([]);
  });

  it("lets the visitor choose an account when the request asks for it", async () => {
    const { post } = await setUp();

    const response = await post("/sign-in/social", {
      provider,
      callbackURL: LANDING,
      additionalParams: { prompt: "select_account" },
    });

    const { url } = (await response.json()) as { url: string };
    expect(new URL(url).searchParams.getAll("prompt")).toEqual([
      "select_account",
    ]);
  });
});

describe("whether a new user's email is verified", () => {
  it.each([true, false])(
    "follows Google when it says %s",
    async (emailVerified) => {
      const { db, signIn } = await setUp();
      providerSends({ ...PERSON, email_verified: emailVerified });

      await signIn("google");

      const users = await db.query.user.findMany();
      expect(users.map((row) => row.emailVerified)).toEqual([emailVerified]);
    }
  );

  // A tenant's admin controls these claims, so they prove nothing about who owns the address.
  it.each([
    { name: "email_verified", claims: { email_verified: true } },
    {
      name: "verified_primary_email",
      claims: {
        email_verified: undefined,
        verified_primary_email: [EMAIL],
      },
    },
  ])("is never taken from Microsoft's $name claim", async ({ claims }) => {
    const { db, signIn } = await setUp();
    providerSends({ ...PERSON, ...claims });

    await signIn("microsoft");
    // Coming back must not verify it either.
    await signIn("microsoft");

    const users = await db.query.user.findMany();
    expect(users.map((row) => row.emailVerified)).toEqual([false]);
  });
});

it("never stores the picture Google sends, on signing up or linking", async () => {
  const { db, link, signIn } = await setUp();
  providerSends({ ...PERSON, picture: "https://example.com/alice.jpg" });

  const signedUp = await signIn("google");

  const expected = { email: EMAIL, image: null, name: "Alice" };
  expect(await db.query.user.findMany()).toMatchObject([expected]);

  const linked = await link("google", cookiesOf(signedUp.headers));

  expect(linked.headers.get("location")).toBe(LANDING);
  expect(await db.query.user.findMany()).toMatchObject([expected]);
});

it("uses Microsoft's sign-in name when it leaves the email out", async () => {
  const { db, signIn } = await setUp();
  providerSends({
    ...PERSON,
    email: undefined,
    preferred_username: "alice@contoso.com",
  });

  await signIn("microsoft");

  const users = await db.query.user.findMany();
  expect(users.map(({ email }) => email)).toEqual(["alice@contoso.com"]);
});
