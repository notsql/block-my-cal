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

// The tenant Microsoft puts every personal account in.
const PERSONAL_TENANT = "9188040d-6c67-4c5b-b112-36a304b66dad";

const idTokenClaims = z.object({
  email: z.string().optional(),
  // Microsoft often leaves the email out, but its sign-in name is the address.
  preferred_username: z.string().optional(),
  tid: z.string().optional(),
});
type IdTokenClaims = z.infer<typeof idTokenClaims>;

// The ID token Google or Microsoft sent when the service was linked; it came straight from
// their token endpoint, so its claims need no signature check here.
const claimsOf = (idToken: string): IdTokenClaims | null => {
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

const findClaims = async (
  db: Database,
  accountId: string
): Promise<IdTokenClaims | null> => {
  const found = await db.query.account.findFirst({
    where: { id: accountId },
    columns: { idToken: true },
  });

  return found?.idToken ? claimsOf(found.idToken) : null;
};

export const isPersonalMicrosoft = async (
  db: Database,
  accountId: string
): Promise<boolean> =>
  (await findClaims(db, accountId))?.tid === PERSONAL_TENANT;

// The address a linked service runs through, which may differ from the organiser's sign-in
// email. Named for Google, its first provider; it reads Microsoft's too.
export const findGoogleEmail = async (
  db: Database,
  accountId: string | null
): Promise<string | null> => {
  if (!accountId) {
    return null;
  }

  const claims = await findClaims(db, accountId);

  return claims?.email ?? claims?.preferred_username ?? null;
};
