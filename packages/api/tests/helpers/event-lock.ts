import type { Database } from "@bmc/db";
import type { PGlite, Transaction } from "@electric-sql/pglite";
import { vi } from "vitest";

const WRITES_GUEST = /\b(?:insert into|update|delete from) "guest"/iu;

// Stands in for another request that committed just before this one got the event lock: the
// statement runs straight behind the lock, ahead of whatever is sent next. It shares the
// transaction, so a refused call undoes it too.
export const runAsLockIsTaken = (
  client: PGlite,
  eventId: string,
  statement: string,
  values: unknown[]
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
          await Promise.all([answer, send(statement, values)]);
        }

        return await answer;
      }) as typeof tx.query;

      return await run(tx);
    });

  vi.spyOn(client, "transaction").mockImplementation(beginWatched as never);
};

// Stands in for another request that commits just before this one first writes to the guest
// table, however late that is. It shares the transaction, so a refused call undoes it too.
export const runBeforeGuestWrite = (
  client: PGlite,
  statement: string,
  values: unknown[]
): void => {
  const begin = client.transaction.bind(client);
  let hasRun = false;

  const beginWatched = <T>(run: (tx: Transaction) => Promise<T>) =>
    begin(async (tx) => {
      const send = tx.query.bind(tx);

      tx.query = (async (...args: Parameters<typeof send>) => {
        if (hasRun || !WRITES_GUEST.test(args[0])) {
          return await send(...args);
        }

        hasRun = true;
        // Sent together, so that it keeps its place ahead of whatever follows.
        const [, answer] = await Promise.all([
          send(statement, values),
          send(...args),
        ]);

        return answer;
      }) as typeof tx.query;

      return await run(tx);
    });

  vi.spyOn(client, "transaction").mockImplementation(beginWatched as never);
};

export const changeMemberAsLockIsTaken = (
  client: PGlite,
  eventId: string,
  change: { memberId: string; set: "role = 'host'" | "status = 'removed'" }
): void => {
  runAsLockIsTaken(
    client,
    eventId,
    `update event_member set ${change.set} where id = $1`,
    [change.memberId]
  );
};

// Runs a change inside an outer transaction, so the advisory locks it takes are still held
// when we look; true when it took this event's lock.
export const takesEventLock = async (
  db: Database,
  eventId: string,
  change: (tx: Database) => Promise<unknown>
): Promise<boolean> =>
  await db.transaction(async (tx) => {
    await change(tx);

    const found = await tx.query.event.findFirst({
      where: { id: eventId },
      columns: {},
      extras: {
        held: (t, { sql: raw }) => raw<boolean>`exists (
          select 1 from pg_locks
          where locktype = 'advisory' and granted
            and ((classid::bigint << 32) | objid::bigint) = hashtextextended(${t.id}, 0)
        )`,
      },
    });

    return found?.held === true;
  });
