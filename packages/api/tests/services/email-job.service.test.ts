import type { Database } from "@bmc/db";
import { event } from "@bmc/db/schema/event";
import type { EventMember } from "@bmc/db/schema/event-member";
import { eventMember } from "@bmc/db/schema/event-member";
import type { Guest } from "@bmc/db/schema/guest";
import { guest } from "@bmc/db/schema/guest";
import type { NewJob } from "@bmc/db/schema/job";
import { job } from "@bmc/db/schema/job";
import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Email, EmailSender } from "../../src/emails/email";
import { runEmailJobs } from "../../src/services/email-job.service";
import {
  createTestDb,
  createUser,
  findJob,
  insertJob as insertAnyJob,
  insertEvent,
  insertGuest,
  insertMember,
} from "../helpers/db";

const CONTENT = {
  subject: "Your interview",
  text: "Hello",
  html: "<p>Hello</p>",
};

const email = (to: string, replyTo = "organiser@example.com"): Email => ({
  to,
  replyTo,
  ...CONTENT,
});

const NAMES_REPLY_TO = /reply/iu;

const MINUTE_MS = 60_000;

const sent = (): Promise<void> => Promise.resolve();

const refuse = (): Promise<void> =>
  Promise.reject(new Error("[resend] 500: Internal error"));

const insertJob = async (db: Database, values: Partial<NewJob> = {}) =>
  await insertAnyJob(db, {
    kind: "email.send",
    payload: email("a@example.com"),
    ...values,
  });

const retryNow = async (db: Database, id: string) => {
  await db
    .update(job)
    .set({ runAfter: new Date(Date.now() - MINUTE_MS) })
    .where(eq(job.id, id));
};

describe("runEmailJobs", () => {
  let db: Database;

  beforeEach(async () => {
    db = await createTestDb();
  });

  it("sends a due email with its job ID and deletes the job", async () => {
    const queued = await insertJob(db, { payload: email("guest@example.com") });
    const send = vi.fn<EmailSender>(sent);

    await runEmailJobs(db, send);

    expect(send).toHaveBeenCalledExactlyOnceWith(
      email("guest@example.com"),
      queued.id
    );
    expect(await findJob(db, queued.id)).toBeUndefined();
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
    expect(await findJob(db, later.id)).toEqual(later);
    expect(await findJob(db, done.id)).toEqual(done);
    expect(await findJob(db, failed.id)).toEqual(failed);
    expect(await findJob(db, calendar.id)).toEqual(calendar);
  });

  it("schedules a failed send for a later retry and still sends the rest", async () => {
    const failing = await insertJob(db, { payload: email("bad@example.com") });
    const fine = await insertJob(db, { payload: email("good@example.com") });
    const send = vi.fn<EmailSender>(({ to }) =>
      to === "bad@example.com" ? refuse() : sent()
    );

    const before = Date.now();
    await runEmailJobs(db, send);

    const retried = await findJob(db, failing.id);
    expect(retried).toMatchObject({
      status: "pending",
      attempts: 1,
      lastError: "[resend] 500: Internal error",
    });
    expect(retried?.runAfter.getTime()).toBeGreaterThan(before);
    expect(send).toHaveBeenCalledTimes(2);
    expect(await findJob(db, fine.id)).toBeUndefined();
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

  it("picks up a job left running by a run that died", async () => {
    const stuck = await insertJob(db, {
      status: "running",
      attempts: 1,
      updatedAt: new Date(Date.now() - 15 * MINUTE_MS),
    });
    const running = await insertJob(db, { status: "running", attempts: 1 });
    const send = vi.fn<EmailSender>(sent);

    await runEmailJobs(db, send);

    expect(send).toHaveBeenCalledExactlyOnceWith(
      email("a@example.com"),
      stuck.id
    );
    expect(await findJob(db, stuck.id)).toBeUndefined();
    expect(await findJob(db, running.id)).toEqual(running);
  });

  it("counts the attempt that a run which died used up", async () => {
    const stuck = await insertJob(db, {
      status: "running",
      attempts: 1,
      updatedAt: new Date(Date.now() - 15 * MINUTE_MS),
    });

    await runEmailJobs(db, refuse);

    expect(await findJob(db, stuck.id)).toMatchObject({
      status: "pending",
      attempts: 2,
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
    expect(await db.query.job.findMany()).toMatchObject([
      { status: "pending" },
      { status: "pending" },
    ]);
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
    const send = vi.fn<EmailSender>(sent).mockImplementationOnce(refuse);

    expect(await runEmailJobs(db, send)).toBe(3);
  });

  it("never holds an email back for another being sent", async () => {
    await insertJob(db, { status: "running", attempts: 1 });
    const queued = await insertJob(db);

    expect(await runEmailJobs(db, sent)).toBe(1);
    expect(await findJob(db, queued.id)).toBeUndefined();
  });
});

describe("who an email job reaches", () => {
  let db: Database;
  let eventId: string;
  let organiser: EventMember;
  let host: EventMember;
  let gina: Guest;

  const toGuest = (guestId = gina.id, replyToId = organiser.id) => ({
    ...CONTENT,
    guestId,
    replyToId,
  });

  const toMember = (memberId = host.id, replyToId = organiser.id) => ({
    ...CONTENT,
    memberId,
    replyToId,
  });

  const deleteMember = async (id: string) => {
    await db.delete(eventMember).where(eq(eventMember.id, id));
  };

  beforeEach(async () => {
    db = await createTestDb();
    eventId = (await insertEvent(db)).id;
    organiser = await insertMember(db, {
      eventId,
      user: await createUser(db, "alice"),
      role: "organiser",
      status: "active",
    });
    host = await insertMember(db, {
      eventId,
      user: await createUser(db, "bob"),
      role: "host",
      status: "active",
    });
    gina = await insertGuest(db, { eventId });
  });

  it("sends to a guest by ID, with only the email's own fields", async () => {
    const queued = await insertJob(db, { payload: toGuest() });
    const send = vi.fn<EmailSender>(sent);

    await runEmailJobs(db, send);

    expect(send.mock.calls).toStrictEqual([
      [email("gina@example.com", "alice@example.com"), queued.id],
    ]);
    expect(await findJob(db, queued.id)).toBeUndefined();
  });

  it("sends to a member by ID, with only the email's own fields", async () => {
    const queued = await insertJob(db, { payload: toMember() });
    const send = vi.fn<EmailSender>(sent);

    await runEmailJobs(db, send);

    expect(send.mock.calls).toStrictEqual([
      [email("bob@example.com", "alice@example.com"), queued.id],
    ]);
    expect(await findJob(db, queued.id)).toBeUndefined();
  });

  it("sends an email that holds addresses as it is, whoever is still here", async () => {
    await db.delete(event);
    const payload = email("gone@example.com", "left@example.com");
    const queued = await insertJob(db, { payload });
    const send = vi.fn<EmailSender>(sent);

    await runEmailJobs(db, send);

    expect(send.mock.calls).toStrictEqual([[payload, queued.id]]);
  });

  it("uses the addresses people have when the job runs", async () => {
    await insertJob(db, { payload: toGuest() });
    await insertJob(db, { payload: toMember() });
    await db.update(guest).set({ email: "gina.new@example.com" });
    await db
      .update(eventMember)
      .set({ email: "bob.new@example.com" })
      .where(eq(eventMember.id, host.id));
    await db
      .update(eventMember)
      .set({ email: "alice.new@example.com" })
      .where(eq(eventMember.id, organiser.id));
    const send = vi.fn<EmailSender>(sent);

    await runEmailJobs(db, send);

    expect(send.mock.calls.map(([one]) => one)).toEqual([
      email("gina.new@example.com", "alice.new@example.com"),
      email("bob.new@example.com", "alice.new@example.com"),
    ]);
  });

  it("starts emails in the order queued, however each names its recipient", async () => {
    const queued = [
      await insertJob(db, { payload: toMember() }),
      await insertJob(db, { payload: email("a@example.com") }),
      await insertJob(db, { payload: toGuest() }),
      await insertJob(db, { payload: email("b@example.com") }),
    ];
    const send = vi.fn<EmailSender>(sent);

    expect(await runEmailJobs(db, send)).toBe(4);

    expect(send.mock.calls.map(([, id]) => id)).toEqual(
      queued.map(({ id }) => id)
    );
  });

  it.each(["invited", "removed"] as const)(
    "still emails a member who is %s",
    async (status) => {
      await db
        .update(eventMember)
        .set({ status })
        .where(eq(eventMember.id, host.id));
      await insertJob(db, { payload: toMember() });
      const send = vi.fn<EmailSender>(sent);

      await runEmailJobs(db, send);

      expect(send.mock.calls.map(([{ to }]) => to)).toEqual([host.email]);
    }
  );

  it("still sends replies to a member who has been removed", async () => {
    await db
      .update(eventMember)
      .set({ status: "removed" })
      .where(eq(eventMember.id, organiser.id));
    await insertJob(db, { payload: toGuest() });
    const send = vi.fn<EmailSender>(sent);

    await runEmailJobs(db, send);

    expect(send.mock.calls.map(([{ replyTo }]) => replyTo)).toEqual([
      organiser.email,
    ]);
  });

  it("sends nothing to a guest no longer in the database, finishing the job, and sends the rest", async () => {
    const dropped = await insertJob(db, { payload: toGuest() });
    const fine = await insertJob(db, { payload: toMember() });
    await db.delete(guest).where(eq(guest.id, gina.id));
    const send = vi.fn<EmailSender>(sent);

    expect(await runEmailJobs(db, send)).toBe(2);

    expect(send.mock.calls.map(([, id]) => id)).toEqual([fine.id]);
    expect(await findJob(db, dropped.id)).toBeUndefined();
    expect(await db.query.job.findMany()).toEqual([]);
  });

  it("sends nothing to a member no longer in the database, finishing the job, and sends the rest", async () => {
    const dropped = await insertJob(db, { payload: toMember() });
    const fine = await insertJob(db, { payload: toGuest() });
    await deleteMember(host.id);
    const send = vi.fn<EmailSender>(sent);

    expect(await runEmailJobs(db, send)).toBe(2);

    expect(send.mock.calls.map(([, id]) => id)).toEqual([fine.id]);
    expect(await findJob(db, dropped.id)).toBeUndefined();
    expect(await db.query.job.findMany()).toEqual([]);
  });

  it("finishes the job when the recipient and the reply-to member are both gone", async () => {
    await insertJob(db, { payload: toGuest() });
    await insertJob(db, { payload: toMember() });
    await db.delete(event);
    const send = vi.fn<EmailSender>(sent);

    await runEmailJobs(db, send);

    expect(send).not.toHaveBeenCalled();
    expect(await db.query.job.findMany()).toEqual([]);
  });

  it("gives up at once when only the reply-to member is gone, saying so, and sends the rest", async () => {
    const guestJob = await insertJob(db, { payload: toGuest() });
    const memberJob = await insertJob(db, { payload: toMember() });
    const fine = await insertJob(db, { payload: toGuest(gina.id, host.id) });
    await deleteMember(organiser.id);
    const send = vi.fn<EmailSender>(sent);

    await runEmailJobs(db, send);

    expect(send.mock.calls.map(([, id]) => id)).toEqual([fine.id]);
    for (const [queued, payload] of [
      [
        guestJob,
        {
          guestId: gina.id,
          replyToId: organiser.id,
          subject: CONTENT.subject,
        },
      ],
      [
        memberJob,
        {
          memberId: host.id,
          replyToId: organiser.id,
          subject: CONTENT.subject,
        },
      ],
    ] as const) {
      // biome-ignore lint/performance/noAwaitInLoops: one read per job checked.
      const failed = await findJob(db, queued.id);
      expect(failed).toMatchObject({
        status: "failed",
        attempts: 1,
        lastError: expect.stringMatching(NAMES_REPLY_TO),
      });
      expect(failed?.payload).toEqual(payload);
    }
  });

  it("looks the addresses up again on a retry, having kept the whole payload", async () => {
    const queued = await insertJob(db, { payload: toGuest() });
    const send = vi.fn<EmailSender>(sent).mockImplementationOnce(refuse);

    await runEmailJobs(db, send);

    const waiting = await findJob(db, queued.id);
    expect(waiting).toMatchObject({ status: "pending", attempts: 1 });
    expect(waiting?.payload).toEqual(toGuest());

    await db.update(guest).set({ email: "gina.new@example.com" });
    await retryNow(db, queued.id);
    await runEmailJobs(db, send);

    expect(send).toHaveBeenLastCalledWith(
      email("gina.new@example.com", organiser.email),
      queued.id
    );
    expect(await findJob(db, queued.id)).toBeUndefined();
  });

  it.each<[string, () => object]>([
    ["no recipient", () => ({ ...CONTENT, replyToId: organiser.id })],
    ["a guest but no reply-to", () => ({ ...CONTENT, guestId: gina.id })],
    ["a member but no reply-to", () => ({ ...CONTENT, memberId: host.id })],
    ["an address but no reply-to", () => ({ ...CONTENT, to: "a@example.com" })],
    ["both a guest and a member", () => ({ ...toGuest(), ...toMember() })],
    [
      "both a guest and an address",
      () => ({ ...toGuest(), ...email("a@example.com") }),
    ],
    ["an ID that is not text", () => ({ ...toGuest(), guestId: 1 })],
    ["no subject", () => ({ ...toGuest(), subject: undefined })],
    ["no text", () => ({ ...toGuest(), text: undefined })],
    ["no HTML", () => ({ ...toMember(), html: undefined })],
  ])("gives up at once on a payload with %s", async (_case, payload) => {
    const unreadable = await insertJob(db, { payload: payload() });
    const fine = await insertJob(db, { payload: toGuest() });
    const send = vi.fn<EmailSender>(sent);

    await runEmailJobs(db, send);

    expect(send.mock.calls.map(([, id]) => id)).toEqual([fine.id]);
    expect(await findJob(db, unreadable.id)).toMatchObject({
      status: "failed",
      attempts: 1,
      lastError: expect.stringContaining("payload"),
    });
  });
});

describe("what an email job keeps of its payload", () => {
  let db: Database;

  beforeEach(async () => {
    db = await createTestDb();
  });

  it("keeps only the subject of an addressed email whose attempts are used up", async () => {
    const queued = await insertJob(db, { attempts: 4 });

    await runEmailJobs(db, refuse);

    const failed = await findJob(db, queued.id);
    expect(failed).toMatchObject({
      status: "failed",
      attempts: 5,
      lastError: "[resend] 500: Internal error",
    });
    expect(failed?.payload).toEqual({ subject: CONTENT.subject });
  });

  it("keeps the IDs and subject of an email whose attempts are used up", async () => {
    const { id: eventId } = await insertEvent(db);
    const replyTo = await insertMember(db, {
      eventId,
      user: await createUser(db, "alice"),
      role: "organiser",
      status: "active",
    });
    const recipient = await insertGuest(db, { eventId });
    const ids = { guestId: recipient.id, replyToId: replyTo.id };
    const queued = await insertJob(db, {
      attempts: 4,
      payload: { ...CONTENT, ...ids },
    });

    await runEmailJobs(db, refuse);

    const failed = await findJob(db, queued.id);
    expect(failed).toMatchObject({ status: "failed", attempts: 5 });
    expect(failed?.payload).toEqual({ ...ids, subject: CONTENT.subject });
  });

  it("drops the body and addresses of an email that cannot be read, keeping what else is there", async () => {
    const { to, text, html } = email("a@example.com");
    const queued = await insertJob(db, {
      payload: { to, text, html, guestId: "gst_1" },
    });

    await runEmailJobs(db, sent);

    const failed = await findJob(db, queued.id);
    expect(failed).toMatchObject({
      status: "failed",
      attempts: 1,
      lastError: expect.stringContaining("payload"),
    });
    expect(failed?.payload).toEqual({ guestId: "gst_1" });
  });

  it.each([{ payload: ["text"] }, { payload: "text" }, { payload: 1 }])(
    "gives up on an email whose payload is $payload and sends the rest",
    async ({ payload }) => {
      const unreadable = await insertJob(db, { payload });
      const fine = await insertJob(db);

      await runEmailJobs(db, sent);

      expect(await findJob(db, unreadable.id)).toMatchObject({
        status: "failed",
        lastError: expect.stringContaining("payload"),
      });
      expect(await findJob(db, fine.id)).toBeUndefined();
    }
  );

  it("keeps the whole email until a retry has sent it", async () => {
    const queued = await insertJob(db);
    const send = vi.fn<EmailSender>(sent).mockImplementationOnce(refuse);

    await runEmailJobs(db, send);

    const waiting = await findJob(db, queued.id);
    expect(waiting).toMatchObject({ status: "pending", attempts: 1 });
    expect(waiting?.payload).toEqual(email("a@example.com"));

    await retryNow(db, queued.id);
    await runEmailJobs(db, send);

    expect(send).toHaveBeenLastCalledWith(email("a@example.com"), queued.id);
    expect(await findJob(db, queued.id)).toBeUndefined();
  });
});
