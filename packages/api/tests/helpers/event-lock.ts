import type { PGlite, Transaction } from "@electric-sql/pglite";
import { vi } from "vitest";

// Stands in for another request that changed a member just before this one got the event lock:
// the change runs straight behind the lock, ahead of whatever is sent next. It shares the
// transaction, so a refused call undoes it too.
export const changeMemberAsLockIsTaken = (
  client: PGlite,
  eventId: string,
  change: { memberId: string; set: "role = 'host'" | "status = 'removed'" }
): void => {
  const begin = client.transaction.bind(client);

  const beginWatched = <T>(run: (tx: Transaction) => Promise<T>) =>
    begin(async (tx) => {
      const send = tx.query.bind(tx);

      tx.query = (async (...args: Parameters<typeof send>) => {
        const answer = send(...args);
        const [text, params] = args;

        if (
          text.includes("pg_advisory_xact_lock") &&
          params?.includes(eventId)
        ) {
          await Promise.all([
            answer,
            send(`update event_member set ${change.set} where id = $1`, [
              change.memberId,
            ]),
          ]);
        }

        return await answer;
      }) as typeof tx.query;

      return await run(tx);
    });

  vi.spyOn(client, "transaction").mockImplementation(beginWatched as never);
};
