import { createAuth } from "@bmc/auth";
import { user } from "@bmc/db/schema/auth";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { recordingEmails } from "./helpers/auth-emails";
import { createTestDb } from "./helpers/db";

const WEB = "http://localhost:3001";
const SERVER = "http://localhost:3000";
const EMAIL = "alice@contoso.com";

const encode = (part: object): string =>
  new TextEncoder()
    .encode(JSON.stringify(part))
    .toBase64({ alphabet: "base64url", omitPadding: true });

// As Microsoft sends it: nothing in it says the address was verified.
const idToken = [
  encode({ alg: "none" }),
  encode({ oid: "oid-1", tid: "tenant-1", name: "Alice", email: EMAIL }),
  "signature",
].join(".");

const cookiesOf = (headers: Headers): string =>
  headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");

const setUp = async () => {
  const db = await createTestDb();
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
    recordingEmails()
  );
  const { headers } = await auth.api.signUpEmail({
    body: { name: "Alice", email: EMAIL, password: "correct-horse-battery" },
    returnHeaders: true,
  });

  // Microsoft sends the browser back with a code, for the address it was sent to.
  const comeBack = async (url: string | undefined, cookie: string) => {
    const state = new URL(url ?? "").searchParams.get("state") ?? "";
    const back = new URL("/api/auth/callback/microsoft", SERVER);
    back.search = new URLSearchParams({ code: "code", state }).toString();

    const response = await auth.handler(
      new Request(back, { headers: { cookie } })
    );

    return response.headers.get("location");
  };

  return { auth, comeBack, db, session: cookiesOf(headers) };
};

describe("Microsoft accounts", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        Promise.resolve(
          Response.json({
            access_token: "access",
            expires_in: 3600,
            id_token: idToken,
            refresh_token: "refresh",
            token_type: "Bearer",
          })
        )
      )
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("links to a signed-in organiser though Microsoft does not verify the address", async () => {
    const { auth, comeBack, db, session } = await setUp();
    const { headers, response } = await auth.api.linkSocialAccount({
      body: {
        provider: "microsoft",
        scopes: ["Calendars.ReadWrite"],
        callbackURL: `${WEB}/linked`,
      },
      headers: new Headers({ cookie: session }),
      returnHeaders: true,
    });

    const location = await comeBack(
      response.url,
      `${session}; ${cookiesOf(headers)}`
    );

    expect(location).toBe(`${WEB}/linked`);
    expect(
      await db.query.account.findFirst({ where: { providerId: "microsoft" } })
    ).toBeDefined();
  });

  // Anyone can put any address on a Microsoft account of their own.
  it("does not let a matching address into someone's account", async () => {
    const { auth, comeBack, db } = await setUp();
    await db.update(user).set({ emailVerified: true });
    const { headers, response } = await auth.api.signInSocial({
      body: { provider: "microsoft", callbackURL: `${WEB}/in` },
      returnHeaders: true,
    });

    const location = await comeBack(response.url, cookiesOf(headers));

    expect(location).toContain("error=account_not_linked");
    expect(
      await db.query.account.findFirst({ where: { providerId: "microsoft" } })
    ).toBeUndefined();
  });
});
