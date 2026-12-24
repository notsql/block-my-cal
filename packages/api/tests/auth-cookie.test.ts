import { createAuth } from "@bmc/auth";
import { describe, expect, it } from "vitest";

import { recordingEmails } from "./helpers/auth-emails";
import { createTestDb } from "./helpers/db";

const SAME_SITE_LAX = /SameSite=Lax/iu;

const testAuth = async () =>
  createAuth(
    {
      BETTER_AUTH_SECRET: "test-secret-that-is-at-least-32-characters",
      BETTER_AUTH_URL: "http://localhost:3000",
      CORS_ORIGIN: "http://localhost:3001",
      GOOGLE_CLIENT_ID: "test-client-id",
      GOOGLE_CLIENT_SECRET: "test-client-secret",
      MICROSOFT_CLIENT_ID: "test-client-id",
      MICROSOFT_CLIENT_SECRET: "test-client-secret",
    },
    await createTestDb(),
    recordingEmails()
  );

describe("session cookie", () => {
  // Lax keeps the cookie off cross-site POSTs, so another site cannot act as a signed-in user.
  it("is SameSite=Lax", async () => {
    const auth = await testAuth();

    const { headers } = await auth.api.signUpEmail({
      body: {
        name: "Alice",
        email: "alice@example.com",
        password: "correct-horse-battery",
      },
      returnHeaders: true,
    });

    expect(headers.get("set-cookie")).toMatch(SAME_SITE_LAX);
  });
});

// The name goes into invitation emails, so it cannot carry a long message.
describe("user name", () => {
  it("refuses a name over 100 characters at sign-up", async () => {
    const auth = await testAuth();

    await expect(
      auth.api.signUpEmail({
        body: {
          name: "a".repeat(101),
          email: "alice@example.com",
          password: "correct-horse-battery",
        },
      })
    ).rejects.toMatchObject({ status: "BAD_REQUEST" });
  });

  it("refuses a name over 100 characters on update", async () => {
    const auth = await testAuth();
    const { headers } = await auth.api.signUpEmail({
      body: {
        name: "Alice",
        email: "alice@example.com",
        password: "correct-horse-battery",
      },
      returnHeaders: true,
    });
    const cookie = headers.get("set-cookie") ?? "";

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
    const auth = await testAuth();
    const { headers } = await auth.api.signUpEmail({
      body: {
        name: "Alice",
        email: "alice@example.com",
        password: "correct-horse-battery",
      },
      returnHeaders: true,
    });
    const cookie = headers.get("set-cookie") ?? "";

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
