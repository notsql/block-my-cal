import type { Database } from "@bmc/db";
import { newId } from "@bmc/db/lib/id";
import type { NewJob } from "@bmc/db/schema/job";
import { job } from "@bmc/db/schema/job";
import { JobKind, JobStatus } from "@bmc/models/job";
import type { AnyColumn, SQL } from "drizzle-orm";
import {
  and,
  eq,
  exists,
  gt,
  inArray,
  lt,
  lte,
  notExists,
  or,
  sql,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";

import type { EmailContent } from "../emails/email";
import { markJobsQueued } from "../lib/queued-jobs";

// Sent together, so the batch stays within Resend's default limit of 5 requests a second.
const BATCH_SIZE = 5;
export const MAX_ATTEMPTS = 5;
// A job still running after this long belongs to a Worker that died mid-send.
const STALE_RUNNING_MS = 10 * 60_000;
const RETRY_BASE_MS = 60_000;
const KEEP_FAILED_MS = 30 * 24 * 60 * 60_000;

// Strict, so naming both a guest and a member matches neither.
export const recipientSchema = z.union([
  z.strictObject({ guestId: z.string() }),
  z.strictObject({ memberId: z.string() }),
]);
export type Recipient = z.infer<typeof recipientSchema>;

// People are named by ID, and their addresses looked up when the email is sent, so nobody
// removed by then is emailed. Addresses are only for people whose rows go with the change.
// `replyToId` is an event member's. One from notcal itself says so, as a
// missing reply address is otherwise a mistake.
export type QueuedEmail = EmailContent &
  (
    | (Recipient & { replyToId: string })
    | { replyTo: string; to: string }
    | { fromNotcal: true; to: string }
  );

// Every insert into the queue goes through here or insertJobsWhen, so that trackQueuedJobs
// hears of it. Never called with no rows.
const insertJobs = async (db: Database, rows: NewJob[]): Promise<void> => {
  await db.insert(job).values(rows);

  markJobsQueued();
};

// Called inside the transaction that needs the email, so the change and its email commit together.
export const enqueueEmail = async (
  db: Database,
  email: QueuedEmail
): Promise<void> => {
  await insertJobs(db, [{ kind: JobKind.EmailSend, payload: email }]);
};

// One insert, so the emails queue in the order given.
export const enqueueEmails = async (
  db: Database,
  emails: QueuedEmail[]
): Promise<void> => {
  if (emails.length === 0) {
    return;
  }

  await insertJobs(
    db,
    emails.map((payload) => ({ kind: JobKind.EmailSend, payload }))
  );
};

// Queues the rows only while `when` holds, checked in the same statement, so a caller's
// guard costs no round trip of its own. That is why this is a select builder, not db.query:
// no unique key exists for ON CONFLICT to check against.
const insertJobsWhen = async (
  db: Database,
  kind: JobKind,
  payloads: unknown[],
  when: SQL | undefined
): Promise<void> => {
  const rows = payloads.map((payload) => ({ id: newId("job"), payload }));

  const added = await db
    .insert(job)
    .select(
      db
        .select({
          id: sql<string>`queued.id`.as("id"),
          kind: sql<JobKind>`${kind}::job_kind`.as("kind"),
          payload: sql<unknown>`queued.payload`.as("payload"),
        })
        .from(
          sql`jsonb_to_recordset(${JSON.stringify(rows)}::jsonb) as queued(id text, payload jsonb)`
        )
        .where(when)
    )
    .returning({ id: job.id });

  if (added.length > 0) {
    markJobsQueued();
  }
};

// The runner reads what the meetings are now. Queued only while `when` holds. `alone` means
// not waiting for the meeting's call to be made.
export const enqueueCalendarJobs = async (
  db: Database,
  kind: typeof JobKind.CalendarUpsert | typeof JobKind.OutlookUpsert,
  request: {
    alone?: true;
    eventId: string;
    meetingIds: string[];
    when: SQL;
  }
): Promise<void> => {
  const { alone, eventId, meetingIds, when } = request;

  await insertJobsWhen(
    db,
    kind,
    [...new Set(meetingIds)].map((meetingId) => ({
      eventId,
      meetingId,
      alone,
    })),
    when
  );
};

// For meetings about to be deleted, so the job names the calendar they were on.
export const enqueueCalendarRemoval = async (
  db: Database,
  accountId: string | null,
  meetingIds: string[]
): Promise<void> => {
  if (accountId === null || meetingIds.length === 0) {
    return;
  }

  await insertJobs(
    db,
    meetingIds.map((meetingId) => ({
      kind: JobKind.CalendarCancel,
      payload: { accountId, meetingId },
    }))
  );
};

// Makes the meetings' calls where they have none. `confirm` is who to email once that is done,
// when no calendar will invite them.
export const enqueueVideoJobs = async (
  db: Database,
  request: {
    confirm?: Recipient[];
    eventId: string;
    meetingIds: string[];
    when?: SQL;
  }
): Promise<void> => {
  const { confirm, eventId, meetingIds, when } = request;

  await insertJobsWhen(
    db,
    JobKind.VideoCreate,
    [...new Set(meetingIds)].map((meetingId) => ({
      eventId,
      meetingId,
      confirm,
    })),
    when
  );
};

// True while a sync of this meeting waits its turn; it will read what the meeting is by then.
export const hasWaitingSync = (
  db: Database,
  kind: JobKind,
  meetingId: string
): SQL =>
  exists(
    db
      .select({ id: job.id })
      .from(job)
      .where(
        and(
          eq(job.kind, kind),
          eq(job.status, JobStatus.Pending),
          sql`${job.payload} ->> 'meetingId' = ${meetingId}`
        )
      )
  );

// Outlook picked the events' IDs, so the jobs carry them; the meetings will be gone.
export const enqueueOutlookRemoval = async (
  db: Database,
  accountId: string | null,
  eventIds: string[]
): Promise<void> => {
  if (accountId === null || eventIds.length === 0) {
    return;
  }

  await insertJobs(
    db,
    eventIds.map((eventId) => ({
      kind: JobKind.OutlookCancel,
      payload: { accountId, eventId },
    }))
  );
};

const payloadEventIs =
  (eventId: string) =>
  (t: { payload: AnyColumn }): SQL =>
    sql`${t.payload} ->> 'eventId' = ${eventId}`;

// Each sync rewrites the whole sheet or workbook tab, so one waiting per event and kind is
// enough. A sync already running does not count: it may have read the meetings before this
// change. Queued only while `when` holds, in the same statement as the check for one waiting.
export const enqueueSheetJob = async (
  db: Database,
  kind: typeof JobKind.ExcelSync | typeof JobKind.SheetSync,
  eventId: string,
  when?: SQL
): Promise<void> => {
  const waiting = db
    .select({ id: job.id })
    .from(job)
    .where(
      and(
        eq(job.kind, kind),
        eq(job.status, JobStatus.Pending),
        payloadEventIs(eventId)(job)
      )
    );

  await insertJobsWhen(db, kind, [{ eventId }], and(notExists(waiting), when));
};

const staleBefore = (now: Date): Date =>
  new Date(now.getTime() - STALE_RUNNING_MS);

const isDue = (t: { runAfter: AnyColumn }): SQL => lte(t.runAfter, sql`now()`);

// One look at the whole queue, so a request that finds it empty skips a claim per kind. A
// pending job is due by the database's clock, which queued it, so a job from this very request
// is never missed.
export const hasDueJobs = async (db: Database): Promise<boolean> => {
  const due = await db.query.job.findFirst({
    where: {
      OR: [
        {
          status: JobStatus.Pending,
          RAW: isDue,
        },
        {
          status: JobStatus.Running,
          updatedAt: { lte: staleBefore(new Date()) },
        },
      ],
    },
    columns: { id: true },
  });

  return due !== undefined;
};

// What a job changes: its meeting, or else its event. Null for an email, which changes neither.
const subjectOf = (t: { payload: AnyColumn }): SQL =>
  sql`coalesce(${t.payload} ->> 'meetingId', ${t.payload} ->> 'eventId')`;

const runningJob = alias(job, "running_job");

// Claims one batch, leaving any job whose subject another run is busy with, so two runs never
// change one meeting, sheet or workbook at once. The attempt is counted here, so a run that
// dies mid-send still uses one up.
export const claimJobs = async (db: Database, kinds: JobKind[], now: Date) => {
  const lockName = `job:${kinds.toSorted().join(",")}`;

  const claimed = await db.transaction(async (tx) => {
    // Claims of the same kinds take turns: neither would see the other's uncommitted running
    // jobs. It must be a statement of its own, awaited first, so that the claim's snapshot is
    // taken once the lock is held. It ends with the transaction, before any job runs, as
    // Hyperdrive's pooling needs.
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtextextended(${lockName}, 0))`
    );

    const sameSubjectRunning = tx
      .select({ id: runningJob.id })
      .from(runningJob)
      .where(
        and(
          inArray(runningJob.kind, kinds),
          eq(runningJob.status, JobStatus.Running),
          gt(runningJob.updatedAt, staleBefore(now)),
          eq(subjectOf(runningJob), subjectOf(job))
        )
      );

    const due = tx
      .select({ id: job.id })
      .from(job)
      .where(
        and(
          inArray(job.kind, kinds),
          or(
            and(
              eq(job.status, JobStatus.Pending),
              lte(job.runAfter, now),
              notExists(sameSubjectRunning)
            ),
            and(
              eq(job.status, JobStatus.Running),
              lte(job.updatedAt, staleBefore(now))
            )
          )
        )
      )
      .orderBy(job.runAfter, job.createdAt, job.id)
      .limit(BATCH_SIZE)
      .for("update", { skipLocked: true });

    return await tx
      .update(job)
      .set({ status: JobStatus.Running, attempts: sql`${job.attempts} + 1` })
      .where(inArray(job.id, due))
      .returning({
        id: job.id,
        kind: job.kind,
        attempts: job.attempts,
        payload: job.payload,
      });
  });

  // RETURNING keeps no order; IDs are UUIDv7, so they sort in the order the jobs were queued.
  return claimed.toSorted((a, b) => a.id.localeCompare(b.id));
};

// An email's body holds links that work as credentials, so it goes once the email is given up
// on, and any addresses with it. Only an object has keys to drop: Postgres refuses to drop them from a scalar.
const payloadToKeep = sql`case
  when ${job.kind} = ${JobKind.EmailSend} and jsonb_typeof(${job.payload}) = 'object'
  then ${job.payload} - 'text' - 'html' - 'to' - 'replyTo'
  else ${job.payload}
end`;

export const finishJob = async (db: Database, id: string): Promise<void> => {
  await db.delete(job).where(eq(job.id, id));
};

// Waits 1, 2, 4 then 8 minutes between attempts, then gives up.
export const failJob = async (
  db: Database,
  failed: { attempts: number; error: unknown; id: string }
): Promise<void> => {
  const lastError =
    failed.error instanceof Error ? failed.error.message : String(failed.error);

  if (failed.attempts >= MAX_ATTEMPTS) {
    await db
      .update(job)
      .set({ status: JobStatus.Failed, lastError, payload: payloadToKeep })
      .where(eq(job.id, failed.id));
    return;
  }

  const delayMs = RETRY_BASE_MS * 2 ** (failed.attempts - 1);

  await db
    .update(job)
    .set({
      status: JobStatus.Pending,
      lastError,
      runAfter: new Date(Date.now() + delayMs),
    })
    .where(eq(job.id, failed.id));
};

// Failed jobs are kept a while so that someone can look into them.
export const deleteOldFailedJobs = async (
  db: Database,
  now: Date
): Promise<void> => {
  await db
    .delete(job)
    .where(
      and(
        eq(job.status, JobStatus.Failed),
        lt(job.updatedAt, new Date(now.getTime() - KEEP_FAILED_MS))
      )
    );
};

interface ClaimedJob {
  attempts: number;
  id: string;
  kind: JobKind;
  payload: unknown;
}

export interface JobHandler {
  kind: JobKind;
  // The work this payload asks for, or null when it is not what the kind needs.
  prepare: (payload: unknown, id: string) => (() => Promise<void>) | null;
}

export const jobHandler = <T>(
  kind: JobKind,
  schema: z.ZodType<T>,
  work: (payload: T, id: string) => Promise<void>
): JobHandler => ({
  kind,
  prepare: (payload, id) => {
    const parsed = schema.safeParse(payload);

    return parsed.success ? () => work(parsed.data, id) : null;
  },
});

// A payload that cannot be read never will be, so that job is given up on at once.
const runJob = async (
  db: Database,
  handlers: JobHandler[],
  { attempts, id, kind, payload }: ClaimedJob
): Promise<void> => {
  const work = handlers
    .find((handler) => handler.kind === kind)
    ?.prepare(payload, id);

  if (!work) {
    await failJob(db, {
      id,
      attempts: MAX_ATTEMPTS,
      error: new Error(`[job] Job ${id} (${kind}) has no valid payload`),
    });
    return;
  }

  try {
    await work();
  } catch (error) {
    await failJob(db, { id, attempts, error });
    return;
  }

  await finishJob(db, id);
};

// Runs one batch of these kinds one at a time, in the order queued: two changes to one
// meeting, sheet or workbook must reach the service in order and never overlap. Returns how
// many it claimed, failed ones included.
export const runJobsInOrder = async (
  db: Database,
  handlers: JobHandler[]
): Promise<number> => {
  const claimed = await claimJobs(
    db,
    handlers.map(({ kind }) => kind),
    new Date()
  );

  for (const one of claimed) {
    // biome-ignore lint/performance/noAwaitInLoops: each job must finish before the next.
    await runJob(db, handlers, one);
  }

  return claimed.length;
};
