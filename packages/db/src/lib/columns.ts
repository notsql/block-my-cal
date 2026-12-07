import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { text, timestamp } from "drizzle-orm/pg-core";

import type { IdPrefix } from "./id";
import { newId } from "./id";

export const primaryId = (prefix: IdPrefix) =>
  text("id")
    .primaryKey()
    .$defaultFn(() => newId(prefix));

export const foreignId = (
  name: string,
  references: () => AnyPgColumn,
  onDelete: "cascade" | "set null"
) => text(name).references(references, { onDelete });

export const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
};
