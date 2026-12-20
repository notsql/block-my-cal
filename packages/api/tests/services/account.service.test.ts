import type { Database } from "@bmc/db";
import { beforeEach, describe, expect, it } from "vitest";

import { findCalendarEmail } from "../../src/services/account.service";
import type { TestUser } from "../helpers/db";
import {
  createTestDb,
  createUser,
  idTokenWith,
  insertAccount,
} from "../helpers/db";

const CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.events";

describe("findCalendarEmail", () => {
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

    expect(await findCalendarEmail(db, google.id)).toBe("alice.work@gmail.com");
  });

  it("is null when no calendar is linked", async () => {
    expect(await findCalendarEmail(db, null)).toBeNull();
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

    expect(await findCalendarEmail(db, google.id)).toBeNull();
  });
});
