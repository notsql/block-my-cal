import type { Database } from "@bmc/db";
import type { AuthProvider } from "@bmc/models/auth";
import { z } from "zod";

// The user's login with this provider that granted this scope, the latest linked if several.
// Better Auth keeps the granted scopes comma-separated.
export const findLinkedAccount = async (
  db: Database,
  userId: string,
  login: { provider: AuthProvider; scope: string }
): Promise<{ id: string } | undefined> =>
  await db.query.account.findFirst({
    where: {
      userId,
      providerId: login.provider,
      scope: { like: `%${login.scope}%` },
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

// Microsoft often leaves the email out, but its sign-in name is the address.
const idTokenClaims = z.union([
  z.object({ email: z.string() }).transform(({ email }) => email),
  z
    .object({ preferred_username: z.string() })
    .transform(({ preferred_username }) => preferred_username),
]);

// The ID token Google or Microsoft sent when the service was linked; it came straight from
// their token endpoint, so its claims need no signature check here.
const emailFromIdToken = (idToken: string): string | null => {
  const [, payload] = idToken.split(".");

  if (!payload) {
    return null;
  }

  try {
    const json = new TextDecoder().decode(
      Uint8Array.fromBase64(payload, { alphabet: "base64url" })
    );

    return idTokenClaims.safeParse(JSON.parse(json)).data ?? null;
  } catch {
    return null;
  }
};

// The address a linked service runs through, which may differ from the organiser's sign-in
// email. Named for Google, its first provider; it reads Microsoft's too.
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
