import type { Database } from "@bmc/db";
import type { ConnectorKind } from "@bmc/models/connector";

import { findAccountOwner } from "../../services/account.service";
import { setAccountBroken } from "../../services/connection.service";
import type { LinkedAccount } from "./access";
import { AccessError } from "./access";

// Runs the work as the account's owner; false when the account is gone, even if it went while
// the work ran. The service refusing access marks every event linked through it, so organisers
// see it needs reconnecting; any success clears the mark.
export const runAsAccount = async (
  db: Database,
  { accountId, kind }: { accountId: string; kind: ConnectorKind },
  work: (account: LinkedAccount) => Promise<void>
): Promise<boolean> => {
  const owner = await findAccountOwner(db, accountId);

  if (!owner) {
    return false;
  }

  try {
    await work({ id: accountId, userId: owner.userId });
  } catch (error) {
    if (!(await findAccountOwner(db, accountId))) {
      return false;
    }

    if (error instanceof AccessError) {
      await setAccountBroken(db, kind, accountId, new Date());
    }

    throw error;
  }

  await setAccountBroken(db, kind, accountId, null);

  return true;
};
