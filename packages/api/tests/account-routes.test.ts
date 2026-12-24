import { createAuth } from "@bmc/auth";
import { describe, expect, it } from "vitest";

import { AUTH_CONFIG, cookiesOf, signInByCode } from "./helpers/auth";
import { recordingEmails } from "./helpers/auth-emails";
import {
  createTestDbWithClient,
  everythingIn,
  insertAccount,
} from "./helpers/db";

const { BETTER_AUTH_URL: SERVER, CORS_ORIGIN: WEB } = AUTH_CONFIG;
const EMAIL = "alice@example.com";

// notcal's own procedures have rules that Better Auth's routes would go round.
describe("Better Auth's own account routes", () => {
  it("answers 404 to unlinking a login or deleting the user, changing nothing", async () => {
    const { client, db } = await createTestDbWithClient();
    const auth = createAuth(AUTH_CONFIG, db, recordingEmails());
    const cookie = cookiesOf(
      await signInByCode(db, { email: EMAIL, name: "Alice" })
    );
    const alice = await db.query.user.findFirst({ where: { email: EMAIL } });
    if (!alice) {
      throw new Error("Alice could not sign in");
    }
    // Two, as Better Auth keeps the last one by itself.
    await insertAccount(db, { providerId: "google", scope: null, user: alice });
    await insertAccount(db, {
      providerId: "microsoft",
      scope: null,
      user: alice,
    });
    const before = await everythingIn(client);
    const post = async (path: string, body: object) =>
      await auth.handler(
        new Request(`${SERVER}/api/auth${path}`, {
          method: "POST",
          headers: { "content-type": "application/json", origin: WEB, cookie },
          body: JSON.stringify(body),
        })
      );

    const unlinked = await post("/unlink-account", { providerId: "google" });
    const deleted = await post("/delete-user", {});

    expect([unlinked.status, deleted.status]).toEqual([404, 404]);
    expect(await everythingIn(client)).toEqual(before);
  });
});
