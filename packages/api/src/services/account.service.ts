import type { Database } from "@bmc/db";
import {
  AuthProvider,
  GOOGLE_CALENDAR_SCOPE,
  GOOGLE_SHEETS_SCOPE,
} from "@bmc/models/auth";
import { z } from "zod";

// The user's Google login granted this scope, the latest linked if several. Better Auth keeps
// the granted scopes comma-separated.
const findGoogleAccount = async (
  db: Database,
  userId: string,
  scope: string
): Promise<{ id: string } | undefined> =>
  await db.query.account.findFirst({
    where: {
      userId,
      providerId: AuthProvider.Google,
      scope: { like: `%${scope}%` },
    },
    columns: { id: true },
    orderBy: { updatedAt: "desc" },
  });

// The user's Google login that may write to their calendar.
export const findCalendarAccount = async (
  db: Database,
  userId: string
): Promise<{ id: string } | undefined> =>
  await findGoogleAccount(db, userId, GOOGLE_CALENDAR_SCOPE);

// The user's Google login that may create sheets, and write to the ones they pick.
export const findSheetsAccount = async (
  db: Database,
  userId: string
): Promise<{ id: string } | undefined> =>
  await findGoogleAccount(db, userId, GOOGLE_SHEETS_SCOPE);

export const findAccountOwner = async (
  db: Database,
  accountId: string
): Promise<{ userId: string } | undefined> =>
  await db.query.account.findFirst({
    where: { id: accountId },
    columns: { userId: true },
  });

const idTokenClaims = z.object({ email: z.string() });

// The ID token Google sent when the calendar was linked; it came straight from
// Google's token endpoint, so its claims need no signature check here.
const emailFromIdToken = (idToken: string): string | null => {
  const [, payload] = idToken.split(".");

  if (!payload) {
    return null;
  }

  try {
    const json = new TextDecoder().decode(
      Uint8Array.fromBase64(payload, { alphabet: "base64url" })
    );

    return idTokenClaims.safeParse(JSON.parse(json)).data?.email ?? null;
  } catch {
    return null;
  }
};

// The Google address a linked calendar belongs to, which may differ from the organiser's sign-in email.
export const findGoogleEmail = async (
  db: Database,
  accountId: string | null
): Promise<string | null> => {
  if (!accountId) {
    return null;
  }

  const found = await db.query.account.findFirst({
    where: { id: accountId },
    columns: { idToken: true },
  });

  if (!found?.idToken) {
    return null;
  }

  return emailFromIdToken(found.idToken);
};
