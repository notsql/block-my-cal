import { createAuth } from "@bmc/auth";
import { describe, expect, it } from "vitest";

import { createTestDb } from "./helpers/db";

const SAME_SITE_LAX = /SameSite=Lax/iu;

describe("session cookie", () => {
  // Lax keeps the cookie off cross-site POSTs, so another site cannot act as a signed-in user.
  it("is SameSite=Lax", async () => {
    const auth = createAuth(
      {
        BETTER_AUTH_SECRET: "test-secret-that-is-at-least-32-characters",
        BETTER_AUTH_URL: "http://localhost:3000",
        CORS_ORIGIN: "http://localhost:3001",
      },
      await createTestDb()
    );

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
