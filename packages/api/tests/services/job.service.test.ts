import type { Database } from "@bmc/db";
import type { NewJob } from "@bmc/db/schema/job";
import { job } from "@bmc/db/schema/job";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Email, EmailSender } from "../../src/emails/email";
import { hasDueJobs, runEmailJobs } from "../../src/services/job.service";
import {
  createTestDb,
  findJob,
  insertJob as insertAnyJob,
} from "../helpers/db";

const email = (to: string): Email => ({
  to,
  replyTo: "organiser@example.com",
  subject: "Your interview",
  text: "Hello",
  html: "<p>Hello</p>",
});

const MINUTE_MS = 60_000;

const sent = (): Promise<void> => Promise.resolve();

const insertJob = async (db: Database, values: Partial<NewJob> = {}) =>
  await insertAnyJob(db, {
    kind: "email.send",
    payload: email("a@example.com"),
    ...values,
  });

describe("runEmailJobs", () => {
  let db: Database;

  beforeEach(async () => {
    db = await createTestDb();
  });

  it("sends a due email with its job ID and marks the job done", async () => {
    const queued = await insertJob(db, { payload: email("guest@example.com") });
    const send = vi.fn<EmailSender>(sent);

    await runEmailJobs(db, send);

    expect(send).toHaveBeenCalledExactlyOnceWith(
      email("guest@example.com"),
      queued.id
    );
    expect(await findJob(db, queued.id)).toMatchObject({
      status: "done",
      attempts: 1,
      lastError: null,
    });
  });

  it("sends emails in the order they were queued", async () => {
    const first = await insertJob(db, { payload: email("first@example.com") });
    const second = await insertJob(db, {
      payload: email("second@example.com"),
    });
    const send = vi.fn<EmailSender>(sent);

    await runEmailJobs(db, send);

    expect(send.mock.calls.map(([, id]) => id)).toEqual([first.id, second.id]);
  });

  it("leaves jobs that are not due, not pending or not emails alone", async () => {
    const later = await insertJob(db, {
      runAfter: new Date(Date.now() + MINUTE_MS),
    });
    const done = await insertJob(db, { status: "done" });
    const failed = await insertJob(db, { status: "failed" });
    const calendar = await insertJob(db, {
      kind: "calendar.upsert",
      payload: {},
    });
    const send = vi.fn<EmailSender>(sent);

    await runEmailJobs(db, send);

    expect(send).not.toHaveBeenCalled();
    expect(await findJob(db, later.id)).toMatchObject({ status: "pending" });
    expect(await findJob(db, done.id)).toMatchObject({ status: "done" });
    expect(await findJob(db, failed.id)).toMatchObject({ status: "failed" });
    expect(await findJob(db, calendar.id)).toMatchObject({
      status: "pending",
    });
  });

  it("schedules a failed send for a later retry and still sends the rest", async () => {
    const failing = await insertJob(db, { payload: email("bad@example.com") });
    const fine = await insertJob(db, { payload: email("good@example.com") });
    const send = vi.fn<EmailSender>((sentEmail) => {
      if (sentEmail.to === "bad@example.com") {
        return Promise.reject(new Error("[resend] 500: Internal error"));
      }

      return Promise.resolve();
    });

    const before = Date.now();
    await runEmailJobs(db, send);

    const retried = await findJob(db, failing.id);
    expect(retried).toMatchObject({
      status: "pending",
      attempts: 1,
      lastError: "[resend] 500: Internal error",
    });
    expect(retried?.runAfter.getTime()).toBeGreaterThan(before);
    expect(await findJob(db, fine.id)).toMatchObject({ status: "done" });
  });

  it("marks a job failed once it runs out of attempts", async () => {
    const queued = await insertJob(db, { attempts: 4 });
    const send = vi.fn<EmailSender>(() =>
      Promise.reject(new Error("[resend] 422: Invalid `to` field"))
    );

    await runEmailJobs(db, send);

    expect(await findJob(db, queued.id)).toMatchObject({
      status: "failed",
      attempts: 5,
      lastError: "[resend] 422: Invalid `to` field",
    });
  });

  it("marks a job failed when its payload is not an email", async () => {
    const queued = await insertJob(db, { payload: { to: 1 } });
    const send = vi.fn<EmailSender>(sent);

    await runEmailJobs(db, send);

    expect(send).not.toHaveBeenCalled();
    expect(await findJob(db, queued.id)).toMatchObject({ status: "failed" });
  });

  it("picks up a job left running by a run that died", async () => {
    const stuck = await insertJob(db, {
      status: "running",
      attempts: 1,
      updatedAt: new Date(Date.now() - 15 * MINUTE_MS),
    });
    const running = await insertJob(db, { status: "running", attempts: 1 });
    const send = vi.fn<EmailSender>(sent);

    await runEmailJobs(db, send);

    expect(send).toHaveBeenCalledOnce();
    expect(await findJob(db, stuck.id)).toMatchObject({
      status: "done",
      attempts: 2,
    });
    expect(await findJob(db, running.id)).toMatchObject({
      status: "running",
    });
  });

  it("does not send the same job twice across runs", async () => {
    await insertJob(db);
    const send = vi.fn<EmailSender>(sent);

    await runEmailJobs(db, send);
    await runEmailJobs(db, send);

    expect(send).toHaveBeenCalledOnce();
  });

  it("sends at most one batch per run", async () => {
    await db.insert(job).values(
      Array.from({ length: 7 }, () => ({
        kind: "email.send" as const,
        payload: email("a@example.com"),
      }))
    );
    const send = vi.fn<EmailSender>(sent);

    await runEmailJobs(db, send);

    expect(send).toHaveBeenCalledTimes(5);
    const left = await db.query.job.findMany({
      where: { status: "pending" },
    });
    expect(left).toHaveLength(2);
  });

  it("tells how many jobs it claimed, at most one batch, and 0 when none are due", async () => {
    await db.insert(job).values(
      Array.from({ length: 7 }, () => ({
        kind: "email.send" as const,
        payload: email("a@example.com"),
      }))
    );

    expect(await runEmailJobs(db, sent)).toBe(5);
    expect(await runEmailJobs(db, sent)).toBe(2);
    expect(await runEmailJobs(db, sent)).toBe(0);
  });

  it("counts the emails that failed among those it claimed", async () => {
    await insertJob(db);
    await insertJob(db, { payload: { to: 1 } });
    await insertJob(db);
    const send = vi
      .fn<EmailSender>(sent)
      .mockRejectedValueOnce(new Error("[resend] 500: Internal error"));

    expect(await runEmailJobs(db, send)).toBe(3);
  });

  it("never holds an email back for another being sent", async () => {
    await insertJob(db, { status: "running", attempts: 1 });
    const queued = await insertJob(db);

    expect(await runEmailJobs(db, sent)).toBe(1);
    expect(await findJob(db, queued.id)).toMatchObject({ status: "done" });
  });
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
