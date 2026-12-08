import { JobKind, JobStatus } from "@bmc/models/job";
import {
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

import { primaryId, timestamps } from "../lib/columns";

export const jobKind = pgEnum("job_kind", JobKind);
export const jobStatus = pgEnum("job_status", JobStatus);

export const job = pgTable(
  "job",
  {
    id: primaryId("job"),
    kind: jobKind("kind").notNull(),
    payload: jsonb("payload").notNull(),
    status: jobStatus("status").default(JobStatus.Pending).notNull(),
    attempts: integer("attempts").default(0).notNull(),
    runAfter: timestamp("run_after", { withTimezone: true })
      .defaultNow()
      .notNull(),
    lastError: text("last_error"),
    ...timestamps,
  },
  (table) => [
    index("job_status_run_after_idx").on(table.status, table.runAfter),
  ]
);

export type Job = typeof job.$inferSelect;
export type NewJob = typeof job.$inferInsert;
