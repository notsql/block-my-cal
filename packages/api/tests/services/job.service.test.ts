import type { Database } from "@bmc/db";
import type { NewJob } from "@bmc/db/schema/job";
import { job } from "@bmc/db/schema/job";
import { JobKind } from "@bmc/models/job";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import {
  deleteOldFailedJobs,
  failJob,
  finishJob,
  hasDueJobs,
  MAX_ATTEMPTS,
  runJobsInOrder,
} from "../../src/services/job.service";
import {
  createTestDb,
  findJob,
  insertJob as insertAnyJob,
} from "../helpers/db";

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;

const KINDS = Object.values(JobKind);

const CONTENT = {
  subject: "Your interview",
  text: "Hello",
  html: "<p>Hello</p>",
};

const ADDRESSES = { to: "a@example.com", replyTo: "organiser@example.com" };

const insertJob = async (db: Database, values: Partial<NewJob> = {}) =>
  await insertAnyJob(db, {
    kind: "email.send",
    payload: { ...CONTENT, ...ADDRESSES },
    ...values,
  });

describe("finishJob", () => {
  let db: Database;

  beforeEach(async () => {
    db = await createTestDb();
  });

  it.each(KINDS)("deletes a finished %s job, and no other", async (kind) => {
    const finished = await insertJob(db, { kind, status: "running" });
    const other = await insertJob(db, { kind, status: "running" });

    await finishJob(db, finished.id);

    expect(await db.query.job.findMany()).toEqual([other]);
  });

  it("does nothing when another run has finished the job already", async () => {
    const queued = await insertJob(db, { status: "running" });

    await finishJob(db, queued.id);
    await finishJob(db, queued.id);

    expect(await db.query.job.findMany()).toEqual([]);
  });
});

describe("failJob", () => {
  let db: Database;

  const error = new Error("[resend] 500: Internal error");

  beforeEach(async () => {
    db = await createTestDb();
  });

  it.each(KINDS)(
    "keeps a %s job that will be retried, with its whole payload",
    async (kind) => {
      const queued = await insertJob(db, {
        kind,
        status: "running",
        attempts: 1,
      });
      const before = Date.now();

      await failJob(db, { id: queued.id, attempts: 1, error });

      const waiting = await findJob(db, queued.id);
      expect(waiting).toMatchObject({
        status: "pending",
        lastError: error.message,
      });
      expect(waiting?.payload).toEqual(queued.payload);
      expect(waiting?.runAfter.getTime()).toBeGreaterThan(before);
    }
  );

  it.each([
    { of: "a guest", who: { guestId: "gst_1", replyToId: "mbr_1" } },
    { of: "a member", who: { memberId: "mbr_2", replyToId: "mbr_1" } },
  ])(
    "leaves the IDs and subject of an email to $of that is given up on",
    async ({ who }) => {
      const queued = await insertJob(db, { payload: { ...CONTENT, ...who } });

      await failJob(db, { id: queued.id, attempts: MAX_ATTEMPTS, error });

      const failed = await findJob(db, queued.id);
      expect(failed).toMatchObject({
        status: "failed",
        lastError: error.message,
      });
      expect(failed?.payload).toEqual({ ...who, subject: CONTENT.subject });
    }
  );

  it("leaves no address on an email that is given up on", async () => {
    const queued = await insertJob(db);

    await failJob(db, { id: queued.id, attempts: MAX_ATTEMPTS, error });

    const failed = await findJob(db, queued.id);
    expect(failed).toMatchObject({
      status: "failed",
      lastError: error.message,
    });
    expect(failed?.payload).toEqual({ subject: CONTENT.subject });
  });

  it.each(KINDS.filter((kind) => kind !== "email.send"))(
    "keeps the whole payload of a %s job that is given up on",
    async (kind) => {
      const queued = await insertJob(db, { kind });

      await failJob(db, { id: queued.id, attempts: MAX_ATTEMPTS, error });

      const failed = await findJob(db, queued.id);
      expect(failed).toMatchObject({
        status: "failed",
        lastError: error.message,
      });
      expect(failed?.payload).toEqual(queued.payload);
    }
  );

  it.each([
    { when: "with tries left", attempts: 1 },
    { when: "out of tries", attempts: MAX_ATTEMPTS },
  ])(
    "brings nothing back when another run has finished the job, $when",
    async ({ attempts }) => {
      const queued = await insertJob(db, { status: "running", attempts });
      await finishJob(db, queued.id);

      await failJob(db, { id: queued.id, attempts, error });

      expect(await db.query.job.findMany()).toEqual([]);
    }
  );
});

describe("runJobsInOrder", () => {
  let db: Database;

  const payload = { eventId: "evt_1", text: "Notes", html: "<p>Notes</p>" };

  beforeEach(async () => {
    db = await createTestDb();
  });

  it("deletes a job once its work is done", async () => {
    await insertJob(db, { kind: "sheet.sync", payload });
    let worked = 0;

    const claimed = await runJobsInOrder(db, [
      {
        kind: "sheet.sync",
        prepare: () => () => {
          worked += 1;
          return Promise.resolve();
        },
      },
    ]);

    expect(claimed).toBe(1);
    expect(worked).toBe(1);
    expect(await db.query.job.findMany()).toEqual([]);
  });

  it.each([
    {
      when: "runs out of attempts",
      attempts: 4,
      work: () => Promise.reject(new Error("Google answered 500")),
    },
    { when: "cannot be read", attempts: 0, work: null },
  ])(
    "leaves a job of another kind whole when it $when",
    async ({ attempts, work }) => {
      const queued = await insertJob(db, {
        kind: "sheet.sync",
        payload,
        attempts,
      });

      await runJobsInOrder(db, [{ kind: "sheet.sync", prepare: () => work }]);

      const failed = await findJob(db, queued.id);
      expect(failed?.status).toBe("failed");
      expect(failed?.payload).toEqual(payload);
    }
  );

  it("brings nothing back when another run finishes the job before this one fails it", async () => {
    const queued = await insertJob(db, { kind: "sheet.sync", payload });

    await runJobsInOrder(db, [
      {
        kind: "sheet.sync",
        prepare: () => async () => {
          await finishJob(db, queued.id);
          throw new Error("Google answered 500");
        },
      },
    ]);

    expect(await db.query.job.findMany()).toEqual([]);
  });
});

describe("deleteOldFailedJobs", () => {
  // Apart from the real time, so the age is judged by the time given.
  const now = new Date("2030-06-30T12:00:00Z");

  let db: Database;

  const daysBefore = (days: number, extraMs = 0): Date =>
    new Date(now.getTime() - days * DAY_MS - extraMs);

  beforeEach(async () => {
    db = await createTestDb();
  });

  it.each(KINDS)(
    "deletes a %s job that failed over 30 days ago",
    async (kind) => {
      await insertJob(db, {
        kind,
        status: "failed",
        updatedAt: daysBefore(30, 1000),
      });

      await deleteOldFailedJobs(db, now);

      expect(await db.query.job.findMany()).toEqual([]);
    }
  );

  it("keeps jobs that failed within the last 30 days", async () => {
    const recent = await insertJob(db, {
      status: "failed",
      createdAt: daysBefore(90),
      updatedAt: daysBefore(29),
    });
    const onTheDot = await insertJob(db, {
      status: "failed",
      updatedAt: daysBefore(30),
    });

    await deleteOldFailedJobs(db, now);

    expect(await findJob(db, recent.id)).toEqual(recent);
    expect(await findJob(db, onTheDot.id)).toEqual(onTheDot);
  });

  it.each(["pending", "running", "done"] as const)(
    "keeps a job that is %s, however old",
    async (status) => {
      const old = await insertJob(db, { status, updatedAt: daysBefore(90) });

      await deleteOldFailedJobs(db, now);

      expect(await findJob(db, old.id)).toEqual(old);
    }
  );
});

describe("hasDueJobs", () => {
  let db: Database;

  beforeEach(async () => {
    db = await createTestDb();
  });

  it("is false while the queue is empty", async () => {
    expect(await hasDueJobs(db)).toBe(false);
  });

  it("is true for a job queued just now, of any kind", async () => {
    await insertJob(db, { kind: "sheet.sync", payload: {} });

    expect(await hasDueJobs(db)).toBe(true);
  });

  it("is false for jobs finished, given up on, or waiting to retry", async () => {
    await insertJob(db, { status: "done" });
    await insertJob(db, { status: "failed" });
    await insertJob(db, { runAfter: new Date(Date.now() + MINUTE_MS) });

    expect(await hasDueJobs(db)).toBe(false);
  });

  it("counts a running job only once it is old enough to have died", async () => {
    const running = await insertJob(db, { status: "running" });

    expect(await hasDueJobs(db)).toBe(false);

    await db
      .update(job)
      .set({ updatedAt: new Date(Date.now() - 11 * MINUTE_MS) })
      .where(eq(job.id, running.id));

    expect(await hasDueJobs(db)).toBe(true);
  });
});
