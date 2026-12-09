import { drizzle } from "drizzle-orm/node-postgres";
import type { PgQueryResultHKT } from "drizzle-orm/pg-core";
import type { PgAsyncDatabase } from "drizzle-orm/pg-core/async";
import { Client } from "pg";

import { relations } from "./relations";

// One client per request, as Cloudflare advises: Hyperdrive does the real pooling. With
// `pipeline`, queries started together go out without waiting for each reply, so they share a
// round trip; Postgres still runs them in the order sent.
export const createDb = async (connectionString: string) => {
  const client = new Client({ connectionString, pipeline: true });

  await client.connect();

  return drizzle({ client, relations });
};

// Driver-neutral, so services run on node-postgres in the Worker and on PGlite in tests.
export type Database = PgAsyncDatabase<PgQueryResultHKT, typeof relations>;
