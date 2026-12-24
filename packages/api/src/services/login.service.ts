import type { Database } from "@bmc/db";
import { account } from "@bmc/db/schema/auth";
import type { LoginsView, LoginView } from "@bmc/models/account";
import { AuthProvider } from "@bmc/models/auth";
import { eq } from "drizzle-orm";

import { moduleError } from "../lib/errors";
import type { SignIn } from "./account.service";
import {
  emailInIdToken,
  findUser,
  isRecentSignIn,
  lockUser,
  signInAgain,
} from "./account.service";
import { listConnectedEvents } from "./event.service";

// The Google and Microsoft accounts somebody signs in with. A stored password is not one.

const listLoginRows = async (db: Database, userId: string) =>
  await db.query.account.findMany({
    where: { userId, providerId: { in: Object.values(AuthProvider) } },
    columns: { id: true, idToken: true, providerId: true },
    orderBy: { createdAt: "asc", id: "asc" },
  });

// A verified email can always be sent a code; anyone else needs another login to get in with.
const canUnlinkOne = (
  person: { emailVerified: boolean } | undefined,
  loginCount: number
): boolean => person?.emailVerified === true || loginCount > 1;

export const listLogins = async (
  db: Database,
  signIn: SignIn
): Promise<LoginsView> => {
  const { userId } = signIn;
  const [recentSignIn, person, rows, events] = await Promise.all([
    isRecentSignIn(db, signIn),
    findUser(db, userId),
    listLoginRows(db, userId),
    listConnectedEvents(db, userId),
  ]);
  const canUnlink = canUnlinkOne(person, rows.length);

  const logins = rows.map(
    ({ id, idToken, providerId }): LoginView => ({
      id,
      provider:
        providerId === AuthProvider.Google
          ? AuthProvider.Google
          : AuthProvider.Microsoft,
      email: emailInIdToken(idToken),
      canUnlink,
      events: events.flatMap(({ connections, ...event }) => {
        const kinds = connections
          .filter(({ accountId }) => accountId === id)
          .map(({ kind }) => kind);

        return kinds.length === 0 ? [] : [{ ...event, connections: kinds }];
      }),
    })
  );

  return { logins, recentSignIn };
};

// Its events' connections go with the row. What was already written to the services stays.
export const unlinkLogin = async (
  db: Database,
  request: { accountId: string; signIn: SignIn }
): Promise<void> => {
  const { accountId, signIn } = request;

  await db.transaction(async (tx) => {
    // Awaited on its own, so that everything after it is read once the lock is held: another
    // unlink has finished by then, and no login can be linked until this one has.
    const person = await lockUser(tx, signIn.userId);
    const [recentSignIn, rows] = await Promise.all([
      isRecentSignIn(tx, signIn),
      listLoginRows(tx, signIn.userId),
    ]);

    if (!recentSignIn) {
      throw signInAgain();
    }

    if (!rows.some(({ id }) => id === accountId)) {
      throw moduleError("account", "NOT_FOUND", "Login not found");
    }

    if (!canUnlinkOne(person, rows.length)) {
      throw moduleError(
        "account",
        "CONFLICT",
        "Verify your email first, or you couldn't sign in again"
      );
    }

    await tx.delete(account).where(eq(account.id, accountId));
  });
};
