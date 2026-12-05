import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { relations } from "./relations";

// `max` stays small: a Worker request should hold few connections; Hyperdrive pools upstream.
const MAX_CONNECTIONS_PER_REQUEST = 5;

export const createDb = (connectionString: string) =>
  drizzle({
    client: new Pool({ connectionString, max: MAX_CONNECTIONS_PER_REQUEST }),
    relations,
  });

export type Database = ReturnType<typeof createDb>;
