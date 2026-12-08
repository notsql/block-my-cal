import type { IdPrefix } from "@bmc/db/lib/id";
import { z } from "zod";

// A TypeID suffix: 26 lowercase Crockford base32 characters, the first at most 7.
const SUFFIX = "[0-7][0-9a-hjkmnp-tv-z]{25}";

export const idSchema = (prefix: IdPrefix) =>
  z.string().regex(new RegExp(`^${prefix}_${SUFFIX}$`, "u"), {
    error: `Expected a ${prefix}_ ID`,
  });
