import { createAuth } from "@bmc/auth";
import { describe, expect, it } from "vitest";

import { AUTH_CONFIG, cookiesOf, signInByCode } from "./helpers/auth";
import { recordingEmails } from "./helpers/auth-emails";
import { createTestDb } from "./helpers/db";

const SAME_SITE_LAX = /SameSite=Lax/iu;

const ALICE = { name: "Alice", email: "alice@example.com" };

const setUp = async () => {
  const db = await createTestDb();

  return { auth: createAuth(AUTH_CONFIG, db, recordingEmails()), db };
};

describe("session cookie", () => {
  // Lax keeps the cookie off cross-site POSTs, so another site cannot act as a signed-in user.
  it("is SameSite=Lax", async () => {
    const { db } = await setUp();

    const headers = await signInByCode(db, ALICE);

    expect(headers.get("set-cookie")).toMatch(SAME_SITE_LAX);
  });
});

// The name goes into invitation emails, so it cannot carry a long message.
describe("user name", () => {
  it("refuses a name over 100 characters at sign-up", async () => {
    const { db } = await setUp();

    await expect(
      signInByCode(db, { ...ALICE, name: "a".repeat(101) })
    ).rejects.toMatchObject({ status: "BAD_REQUEST" });
  });

  it("refuses a name over 100 characters on update", async () => {
    const { auth, db } = await setUp();
    const cookie = cookiesOf(await signInByCode(db, ALICE));

    await expect(
      auth.api.updateUser({
        body: { name: "a".repeat(101) },
        headers: new Headers({ cookie }),
      })
    ).rejects.toMatchObject({ status: "BAD_REQUEST" });
  });
});

// Calendar jobs run long after the organiser leaves, so linking must return a refresh token.
describe("linking Google", () => {
  it("asks for calendar access offline, with consent", async () => {
    const { auth, db } = await setUp();
    const cookie = cookiesOf(await signInByCode(db, ALICE));

    const { url } = await auth.api.linkSocialAccount({
      body: {
        provider: "google",
        scopes: ["https://www.googleapis.com/auth/calendar.events"],
        callbackURL: "http://localhost:3001/events",
      },
      headers: new Headers({ cookie }),
    });
    const params = new URL(url).searchParams;

    expect(params.get("access_type")).toBe("offline");
    expect(params.get("prompt")).toBe("consent");
    expect(params.get("scope")).toContain(
      "https://www.googleapis.com/auth/calendar.events"
    );
  });
});
