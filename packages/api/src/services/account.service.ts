import type { Database } from "@bmc/db";
import { AuthProvider, GOOGLE_CALENDAR_SCOPE } from "@bmc/models/auth";
import { z } from "zod";

// The user's Google login that may write to their calendar, the latest linked if several.
// Better Auth keeps the granted scopes comma-separated.
export const findCalendarAccount = async (
  db: Database,
  userId: string
): Promise<{ id: string } | undefined> =>
  await db.query.account.findFirst({
    where: {
      userId,
      providerId: AuthProvider.Google,
      scope: { like: `%${GOOGLE_CALENDAR_SCOPE}%` },
    },
    columns: { id: true },
    orderBy: { updatedAt: "desc" },
  });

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
export const findCalendarEmail = async (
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
