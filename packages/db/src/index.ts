import { drizzle } from "drizzle-orm/node-postgres";
import type { PgQueryResultHKT } from "drizzle-orm/pg-core";
import type { PgAsyncDatabase } from "drizzle-orm/pg-core/async";
import { Pool } from "pg";

import { relations } from "./relations";

// `max` stays small: a Worker request should hold few connections; Hyperdrive pools upstream.
const MAX_CONNECTIONS_PER_REQUEST = 5;

export const createDb = (connectionString: string) =>
  drizzle({
    client: new Pool({ connectionString, max: MAX_CONNECTIONS_PER_REQUEST }),
    relations,
  });

// Driver-neutral, so services run on node-postgres in the Worker and on PGlite in tests.
export type Database = PgAsyncDatabase<PgQueryResultHKT, typeof relations>;
