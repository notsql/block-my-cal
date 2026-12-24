import { createAuth } from "@bmc/auth";
import type { Database } from "@bmc/db";
import { user } from "@bmc/db/schema/auth";
import { eq } from "drizzle-orm";
import { afterEach, describe, expect, it, vi } from "vitest";

import { recordingEmails } from "./helpers/auth-emails";
import { createTestDb, insertAccount } from "./helpers/db";

const WEB = "http://localhost:3001";
const SERVER = "http://localhost:3000";
const EMAIL = "alice@example.com";
const PASSWORD = "correct-horse-battery";
const PROVIDERS = ["google", "microsoft"] as const;
const SIX_DIGITS = /^\d{6}$/u;
const MINUTE = 60 * 1000;

const cookiesOf = (headers: Headers): string =>
  headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");

// A code that is certainly not the one sent.
const otherThan = (code: string): string =>
  code === "111111" ? "222222" : "111111";

const setUp = async () => {
  const db = await createTestDb();
  const emails = recordingEmails();
  const auth = createAuth(
    {
      BETTER_AUTH_SECRET: "test-secret-that-is-at-least-32-characters",
      BETTER_AUTH_URL: SERVER,
      CORS_ORIGIN: WEB,
      GOOGLE_CLIENT_ID: "test-client-id",
      GOOGLE_CLIENT_SECRET: "test-client-secret",
      MICROSOFT_CLIENT_ID: "test-client-id",
      MICROSOFT_CLIENT_SECRET: "test-client-secret",
    },
    db,
    emails
  );

  const post = async (path: string, body: object, cookie = "") =>
    await auth.handler(
      new Request(`${SERVER}/api/auth${path}`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: WEB, cookie },
        body: JSON.stringify(body),
      })
    );

  const askForCode = async (type = "sign-in", email = EMAIL) =>
    await post("/email-otp/send-verification-otp", { email, type });

  // The code in the latest email.
  const sentCode = (): string => {
    const [message] = emails.sendCode.mock.lastCall ?? [];

    if (!message) {
      throw new Error("No code was emailed");
    }

    return message.code;
  };

  const signInWithCode = async (otp: string) =>
    await post("/sign-in/email-otp", { email: EMAIL, otp });

  const signInWithPassword = async () =>
    await post("/sign-in/email", { email: EMAIL, password: PASSWORD });

  // Signs up with a password, which leaves the address unverified. Returns the cookies.
  const signUp = async () => {
    const response = await post("/sign-up/email", {
      name: "Alice",
      email: EMAIL,
      password: PASSWORD,
    });
    expect(response.status).toBe(200);

    return cookiesOf(response.headers);
  };

  // Straight from the database, not from the copy of the session in the cookie.
  const userOf = async (cookie: string) =>
    (
      await auth.api.getSession({
        headers: new Headers({ cookie }),
        query: { disableCookieCache: true },
      })
    )?.user;

  return {
    askForCode,
    db,
    emails,
    post,
    sentCode,
    signInWithCode,
    signInWithPassword,
    signUp,
    userOf,
  };
};

const linkProvider = async (
  db: Database,
  providerId: (typeof PROVIDERS)[number]
) => {
  const found = await db.query.user.findFirst({ where: { email: EMAIL } });

  if (!found) {
    throw new Error("Nobody to link an account to");
  }

  await insertAccount(db, { providerId, scope: "openid", user: found });
};

const accountsIn = async (db: Database) =>
  await db.query.account.findMany({ orderBy: { id: "asc" } });

const verify = async (db: Database) => {
  await db
    .update(user)
    .set({ emailVerified: true })
    .where(eq(user.email, EMAIL));
};

const isVerified = async (db: Database) =>
  (await db.query.user.findFirst({ where: { email: EMAIL } }))?.emailVerified;

afterEach(() => {
  vi.useRealTimers();
});

describe("asking for a sign-in code", () => {
  it("emails six digits to an address nobody has used", async () => {
    const { askForCode, emails } = await setUp();

    const response = await askForCode();

    expect(response.status).toBe(200);
    expect(emails.sendCode).toHaveBeenCalledExactlyOnceWith({
      to: EMAIL,
      code: expect.stringMatching(SIX_DIGITS),
      purpose: "sign-in",
    });
    expect(emails.sendUseUsualSignIn).not.toHaveBeenCalled();
  });

  it("never stores the code itself", async () => {
    const { askForCode, db, sentCode } = await setUp();

    await askForCode();

    const stored = await db.query.verification.findMany();
    expect(stored).toHaveLength(1);
    expect(stored[0]?.value).not.toContain(sentCode());
  });

  it("refuses something that is not an email address", async () => {
    const { askForCode, emails } = await setUp();

    const response = await askForCode("sign-in", "not-an-address");

    expect(response.status).toBe(400);
    expect(emails.sendCode).not.toHaveBeenCalled();
    expect(emails.sendUseUsualSignIn).not.toHaveBeenCalled();
  });
});

describe("signing in with a code", () => {
  it("creates a verified user with no name for a new address", async () => {
    const { askForCode, db, sentCode, signInWithCode, userOf } = await setUp();
    await askForCode();

    const response = await signInWithCode(sentCode());

    expect(response.status).toBe(200);
    const expected = { email: EMAIL, emailVerified: true, name: "" };
    expect(await userOf(cookiesOf(response.headers))).toMatchObject(expected);
    expect(await db.query.user.findMany()).toMatchObject([expected]);
  });

  it("signs a returning person in to the same user", async () => {
    const { askForCode, db, sentCode, signInWithCode, userOf } = await setUp();
    await askForCode();
    const first = await signInWithCode(sentCode());
    await askForCode();

    const second = await signInWithCode(sentCode());

    expect(second.status).toBe(200);
    const returned = await userOf(cookiesOf(second.headers));
    expect(returned?.id).toBeDefined();
    expect(returned?.id).toBe((await userOf(cookiesOf(first.headers)))?.id);
    expect(await db.query.user.findMany()).toHaveLength(1);
  });

  it("works only once per code", async () => {
    const { askForCode, sentCode, signInWithCode } = await setUp();
    await askForCode();
    expect((await signInWithCode(sentCode())).status).toBe(200);

    const again = await signInWithCode(sentCode());

    expect(again.status).toBe(400);
    expect(await again.json()).toMatchObject({ code: "INVALID_OTP" });
  });

  it("still takes the right code after two wrong ones", async () => {
    const { askForCode, sentCode, signInWithCode } = await setUp();
    await askForCode();
    const wrong = otherThan(sentCode());

    const first = await signInWithCode(wrong);
    const second = await signInWithCode(wrong);

    expect(first.status).toBe(400);
    expect(await first.json()).toMatchObject({ code: "INVALID_OTP" });
    expect(second.status).toBe(400);
    expect(await second.json()).toMatchObject({ code: "INVALID_OTP" });
    expect((await signInWithCode(sentCode())).status).toBe(200);
  });

  it("refuses even the right code after three wrong ones", async () => {
    const { askForCode, db, sentCode, signInWithCode } = await setUp();
    await askForCode();
    const wrong = otherThan(sentCode());

    await signInWithCode(wrong);
    await signInWithCode(wrong);
    const third = await signInWithCode(wrong);
    expect(await third.json()).toMatchObject({ code: "INVALID_OTP" });

    const response = await signInWithCode(sentCode());
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ code: "TOO_MANY_ATTEMPTS" });
    expect(await db.query.user.findMany()).toEqual([]);
  });

  it("takes a code that is almost 10 minutes old", async () => {
    const { askForCode, sentCode, signInWithCode } = await setUp();
    vi.useFakeTimers({ toFake: ["Date"] });
    await askForCode();
    vi.setSystemTime(Date.now() + 10 * MINUTE - 5000);

    expect((await signInWithCode(sentCode())).status).toBe(200);
  });

  it("refuses a code that is over 10 minutes old", async () => {
    const { askForCode, db, sentCode, signInWithCode } = await setUp();
    vi.useFakeTimers({ toFake: ["Date"] });
    await askForCode();
    vi.setSystemTime(Date.now() + 10 * MINUTE + 5000);

    const response = await signInWithCode(sentCode());

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "OTP_EXPIRED" });
    expect(await db.query.user.findMany()).toEqual([]);
  });
});

// Whoever signed up with the address never proved it was theirs, so the code's owner takes over.
it("verifies an unverified password user and shuts out the old password and sessions", async () => {
  const context = await setUp();
  const { askForCode, db, emails, sentCode, signInWithCode, userOf } = context;
  const oldCookie = await context.signUp();
  const before = await userOf(oldCookie);
  await askForCode();
  expect(emails.sendUseUsualSignIn).not.toHaveBeenCalled();

  const response = await signInWithCode(sentCode());

  expect(response.status).toBe(200);
  expect(await userOf(cookiesOf(response.headers))).toMatchObject({
    id: before?.id,
    emailVerified: true,
  });
  expect(await userOf(oldCookie)).toBeUndefined();
  expect((await context.signInWithPassword()).status).toBe(401);
  expect(await accountsIn(db)).toEqual([]);
});

describe.each(PROVIDERS)("an unverified user with a %s account", (provider) => {
  it.each([EMAIL, "ALICE@Example.com"])(
    "is told to sign in as before, not sent a code, when %s is entered",
    async (email) => {
      const context = await setUp();
      const { askForCode, db, emails, userOf } = context;
      const cookie = await context.signUp();
      await linkProvider(db, provider);
      const accounts = await accountsIn(db);

      const response = await askForCode("sign-in", email);

      expect(response.status).toBe(200);
      expect(emails.sendUseUsualSignIn).toHaveBeenCalledExactlyOnceWith({
        to: EMAIL,
      });
      expect(emails.sendCode).not.toHaveBeenCalled();
      expect(accounts).toHaveLength(2);
      expect(await accountsIn(db)).toEqual(accounts);
      expect(await userOf(cookie)).toMatchObject({ emailVerified: false });
      expect((await context.signInWithPassword()).status).toBe(200);
    }
  );

  it("gets the same answer as an address nobody has used", async () => {
    const context = await setUp();
    await context.signUp();
    await linkProvider(context.db, provider);

    const known = await context.askForCode();
    const unknown = await context.askForCode("sign-in", "bob@example.com");

    expect(known.status).toBe(200);
    expect(known.status).toBe(unknown.status);
    expect(await known.json()).toEqual(await unknown.json());
  });

  it("keeps everything when a code sent before the account was linked is used", async () => {
    const context = await setUp();
    const { askForCode, db, sentCode, signInWithCode, userOf } = context;
    const cookie = await context.signUp();
    await askForCode();
    await linkProvider(db, provider);
    const accounts = await accountsIn(db);

    await signInWithCode(sentCode());

    expect(accounts).toHaveLength(2);
    expect(await accountsIn(db)).toEqual(accounts);
    expect(await userOf(cookie)).toBeDefined();
    expect((await context.signInWithPassword()).status).toBe(200);
  });

  it("keeps everything when a code sent before the user existed is used", async () => {
    const context = await setUp();
    const { askForCode, db, sentCode, signInWithCode, userOf } = context;
    await askForCode();
    const cookie = await context.signUp();
    await linkProvider(db, provider);
    const accounts = await accountsIn(db);

    await signInWithCode(sentCode());

    expect(accounts).toHaveLength(2);
    expect(await accountsIn(db)).toEqual(accounts);
    expect(await userOf(cookie)).toBeDefined();
    expect((await context.signInWithPassword()).status).toBe(200);
  });

  it("cannot sign in with a verification code, and loses nothing by trying", async () => {
    const context = await setUp();
    const { askForCode, db, sentCode, signInWithCode, userOf } = context;
    const cookie = await context.signUp();
    await linkProvider(db, provider);
    const accounts = await accountsIn(db);
    await askForCode("email-verification");

    const response = await signInWithCode(sentCode());

    expect(response.status).toBe(400);
    expect(await accountsIn(db)).toEqual(accounts);
    expect(await userOf(cookie)).toMatchObject({ emailVerified: false });
  });

  it("verifies the address with a code, then signs in with codes, keeping everything", async () => {
    const context = await setUp();
    const { askForCode, db, emails, post, sentCode, userOf } = context;
    const cookie = await context.signUp();
    await linkProvider(db, provider);
    const accounts = await accountsIn(db);

    const asked = await askForCode("email-verification");

    expect(asked.status).toBe(200);
    expect(emails.sendCode).toHaveBeenCalledExactlyOnceWith({
      to: EMAIL,
      code: expect.stringMatching(SIX_DIGITS),
      purpose: "verify",
    });
    expect(emails.sendUseUsualSignIn).not.toHaveBeenCalled();

    const verified = await post("/email-otp/verify-email", {
      email: EMAIL,
      otp: sentCode(),
    });

    expect(verified.status).toBe(200);
    expect(await isVerified(db)).toBe(true);
    expect(await accountsIn(db)).toEqual(accounts);
    expect(await userOf(cookie)).toBeDefined();
    expect((await context.signInWithPassword()).status).toBe(200);

    await askForCode();
    const signedIn = await context.signInWithCode(sentCode());

    expect(signedIn.status).toBe(200);
    expect(await accountsIn(db)).toEqual(accounts);
    expect(await userOf(cookie)).toBeDefined();
  });
});

it("signs a verified user with linked accounts in with a code, keeping everything", async () => {
  const context = await setUp();
  const { askForCode, db, emails, sentCode, signInWithCode, userOf } = context;
  const cookie = await context.signUp();
  await linkProvider(db, "google");
  await linkProvider(db, "microsoft");
  await verify(db);
  const accounts = await accountsIn(db);
  await askForCode();

  const response = await signInWithCode(sentCode());

  expect(response.status).toBe(200);
  expect(emails.sendUseUsualSignIn).not.toHaveBeenCalled();
  expect(accounts).toHaveLength(3);
  expect(await accountsIn(db)).toEqual(accounts);
  expect((await userOf(cookiesOf(response.headers)))?.id).toBe(
    (await userOf(cookie))?.id
  );
  expect((await context.signInWithPassword()).status).toBe(200);
});

it("leaves the password and sessions alone when a password user verifies the address", async () => {
  const context = await setUp();
  const { askForCode, db, post, sentCode, userOf } = context;
  const cookie = await context.signUp();
  await askForCode("email-verification");

  const response = await post("/email-otp/verify-email", {
    email: EMAIL,
    otp: sentCode(),
  });

  expect(response.status).toBe(200);
  expect(await userOf(cookie)).toMatchObject({ emailVerified: true });
  expect(await accountsIn(db)).toHaveLength(1);
  expect((await context.signInWithPassword()).status).toBe(200);
});

describe("an email that cannot be sent", () => {
  it.each(["sign-in", "email-verification"])(
    "fails the request for a %s code",
    async (type) => {
      const { askForCode, emails, signUp } = await setUp();
      await signUp();
      emails.sendCode.mockRejectedValue(new Error("[resend] 500: Down"));

      const response = await askForCode(type);

      expect(emails.sendCode).toHaveBeenCalledOnce();
      expect(response.status).toBeGreaterThanOrEqual(500);
    }
  );

  it("fails the request when it was the one about signing in as before", async () => {
    const { askForCode, db, emails, signUp } = await setUp();
    await signUp();
    await linkProvider(db, "google");
    emails.sendUseUsualSignIn.mockRejectedValue(
      new Error("[resend] 500: Down")
    );

    const response = await askForCode();

    expect(emails.sendUseUsualSignIn).toHaveBeenCalledOnce();
    expect(response.status).toBeGreaterThanOrEqual(500);
  });
});

describe("the plugin's other routes", () => {
  it.each([
    { path: "/email-otp/request-password-reset", body: { email: EMAIL } },
    { path: "/forget-password/email-otp", body: { email: EMAIL } },
    {
      path: "/email-otp/reset-password",
      body: { email: EMAIL, otp: "123456", password: "another-long-password" },
    },
    {
      path: "/email-otp/request-email-change",
      body: { newEmail: "new@example.com" },
    },
    {
      path: "/email-otp/change-email",
      body: { newEmail: "new@example.com", otp: "123456" },
    },
  ])("answers $path with a 404", async ({ path, body }) => {
    const { askForCode, emails, post, signUp } = await setUp();
    const cookie = await signUp();
    expect((await askForCode()).status).toBe(200);
    emails.sendCode.mockClear();

    const response = await post(path, body, cookie);

    expect(response.status).toBe(404);
    expect(emails.sendCode).not.toHaveBeenCalled();
  });

  it("answers a check of the right code with a 404, leaving the code usable", async () => {
    const { askForCode, post, sentCode, signInWithCode } = await setUp();
    await askForCode();

    const response = await post("/email-otp/check-verification-otp", {
      email: EMAIL,
      otp: sentCode(),
      type: "sign-in",
    });

    expect(response.status).toBe(404);
    expect((await signInWithCode(sentCode())).status).toBe(200);
  });
});
