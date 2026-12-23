import type { Database } from "@bmc/db";
import { beforeEach, describe, expect, it } from "vitest";

import { findAccountEmail } from "../../src/services/account.service";
import type { TestUser } from "../helpers/db";
import {
  createTestDb,
  createUser,
  idTokenWith,
  insertAccount,
} from "../helpers/db";

const CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.events";

describe("findAccountEmail", () => {
  let db: Database;
  let alice: TestUser;

  beforeEach(async () => {
    db = await createTestDb();
    alice = await createUser(db, "alice");
  });

  it("reads the Google email from the account's ID token", async () => {
    const google = await insertAccount(db, {
      providerId: "google",
      scope: CALENDAR_SCOPE,
      user: alice,
      idToken: idTokenWith({ email: "alice.work@gmail.com" }),
    });

    expect(await findAccountEmail(db, google.id)).toBe("alice.work@gmail.com");
  });

  it("falls back to the sign-in name when Microsoft leaves the email out", async () => {
    const microsoft = await insertAccount(db, {
      providerId: "microsoft",
      scope: "Calendars.ReadWrite",
      user: alice,
      idToken: idTokenWith({ preferred_username: "alice@contoso.com" }),
    });

    expect(await findAccountEmail(db, microsoft.id)).toBe("alice@contoso.com");
  });

  it("is null when no calendar is linked", async () => {
    expect(await findAccountEmail(db, null)).toBeNull();
  });

  it.each([
    ["no ID token", undefined],
    ["an unreadable ID token", "not-a-jwt"],
    ["an ID token without an email", idTokenWith({ sub: "123" })],
  ])("is null for an account with %s", async (_case, idToken) => {
    const google = await insertAccount(db, {
      providerId: "google",
      scope: CALENDAR_SCOPE,
      user: alice,
      idToken,
    });

    expect(await findAccountEmail(db, google.id)).toBeNull();
  });
});
