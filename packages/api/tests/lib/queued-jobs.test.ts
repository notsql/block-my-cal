import type { Database } from "@bmc/db";
import type { PGlite } from "@electric-sql/pglite";
import { sql } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { trackQueuedJobs } from "../../src/lib/queued-jobs";
import { runEmailJobs } from "../../src/services/email-job.service";
import type { QueuedEmail } from "../../src/services/job.service";
import {
  enqueueCalendarJobs,
  enqueueCalendarRemoval,
  enqueueEmail,
  enqueueEmails,
  enqueueOutlookRemoval,
  enqueueSheetJob,
  enqueueVideoJobs,
  hasDueJobs,
} from "../../src/services/job.service";
import { createTestDbWithClient, insertJob } from "../helpers/db";

const HOLDS = sql`true`;
const DOES_NOT_HOLD = sql`false`;

const CONTENT = {
  subject: "Your interview",
  text: "Hello",
  html: "<p>Hello</p>",
};

const email = (to: string): QueuedEmail => ({
  to,
  replyTo: "organiser@example.com",
  ...CONTENT,
});

const TO_GUEST: QueuedEmail = {
  guestId: "gst_1",
  replyToId: "mbr_1",
  ...CONTENT,
};

const TO_MEMBER: QueuedEmail = {
  memberId: "mbr_2",
  replyToId: "mbr_1",
  ...CONTENT,
};

interface Enqueue {
  enqueue: (db: Database) => Promise<void>;
  name: string;
}

const ADDS_ROWS: (Enqueue & { rows: { kind: string; payload: unknown }[] })[] =
  [
    {
      name: "a single email",
      enqueue: (db) => enqueueEmail(db, email("a@example.com")),
      rows: [{ kind: "email.send", payload: email("a@example.com") }],
    },
    {
      name: "a single email to a guest by ID",
      enqueue: (db) => enqueueEmail(db, TO_GUEST),
      rows: [{ kind: "email.send", payload: TO_GUEST }],
    },
    {
      name: "several emails",
      enqueue: (db) =>
        enqueueEmails(db, [
          email("b@example.com"),
          TO_MEMBER,
          TO_GUEST,
          email("a@example.com"),
        ]),
      rows: [
        { kind: "email.send", payload: email("b@example.com") },
        { kind: "email.send", payload: TO_MEMBER },
        { kind: "email.send", payload: TO_GUEST },
        { kind: "email.send", payload: email("a@example.com") },
      ],
    },
    {
      name: "Google Calendar jobs",
      enqueue: (db) =>
        enqueueCalendarJobs(db, "calendar.upsert", {
          eventId: "evt_1",
          meetingIds: ["mtg_2", "mtg_1", "mtg_2"],
          when: HOLDS,
        }),
      rows: [
        {
          kind: "calendar.upsert",
          payload: { eventId: "evt_1", meetingId: "mtg_2" },
        },
        {
          kind: "calendar.upsert",
          payload: { eventId: "evt_1", meetingId: "mtg_1" },
        },
      ],
    },
    {
      name: "Outlook calendar jobs",
      enqueue: (db) =>
        enqueueCalendarJobs(db, "outlook.upsert", {
          alone: true,
          eventId: "evt_1",
          meetingIds: ["mtg_1"],
          when: HOLDS,
        }),
      rows: [
        {
          kind: "outlook.upsert",
          payload: { alone: true, eventId: "evt_1", meetingId: "mtg_1" },
        },
      ],
    },
    {
      name: "calendar removal",
      enqueue: (db) => enqueueCalendarRemoval(db, "acc_1", ["mtg_2", "mtg_1"]),
      rows: [
        {
          kind: "calendar.cancel",
          payload: { accountId: "acc_1", meetingId: "mtg_2" },
        },
        {
          kind: "calendar.cancel",
          payload: { accountId: "acc_1", meetingId: "mtg_1" },
        },
      ],
    },
    {
      name: "video jobs",
      enqueue: (db) =>
        enqueueVideoJobs(db, {
          confirm: [{ guestId: "gst_1" }, { memberId: "mbr_1" }],
          eventId: "evt_1",
          meetingIds: ["mtg_2", "mtg_1"],
        }),
      rows: [
        {
          kind: "video.create",
          payload: {
            confirm: [{ guestId: "gst_1" }, { memberId: "mbr_1" }],
            eventId: "evt_1",
            meetingId: "mtg_2",
          },
        },
        {
          kind: "video.create",
          payload: {
            confirm: [{ guestId: "gst_1" }, { memberId: "mbr_1" }],
            eventId: "evt_1",
            meetingId: "mtg_1",
          },
        },
      ],
    },
    {
      name: "Outlook removal",
      enqueue: (db) => enqueueOutlookRemoval(db, "acc_1", ["AAMk-2", "AAMk-1"]),
      rows: [
        {
          kind: "outlook.cancel",
          payload: { accountId: "acc_1", eventId: "AAMk-2" },
        },
        {
          kind: "outlook.cancel",
          payload: { accountId: "acc_1", eventId: "AAMk-1" },
        },
      ],
    },
    {
      name: "a Google Sheets job",
      enqueue: (db) => enqueueSheetJob(db, "sheet.sync", "evt_1"),
      rows: [{ kind: "sheet.sync", payload: { eventId: "evt_1" } }],
    },
    {
      name: "an Excel job",
      enqueue: (db) => enqueueSheetJob(db, "excel.sync", "evt_1", HOLDS),
      rows: [{ kind: "excel.sync", payload: { eventId: "evt_1" } }],
    },
  ];

const ADDS_NOTHING: Enqueue[] = [
  { name: "no emails", enqueue: (db) => enqueueEmails(db, []) },
  {
    name: "calendar jobs for no meetings",
    enqueue: (db) =>
      enqueueCalendarJobs(db, "calendar.upsert", {
        eventId: "evt_1",
        meetingIds: [],
        when: HOLDS,
      }),
  },
  {
    name: "calendar jobs whose condition does not hold",
    enqueue: (db) =>
      enqueueCalendarJobs(db, "outlook.upsert", {
        eventId: "evt_1",
        meetingIds: ["mtg_1"],
        when: DOES_NOT_HOLD,
      }),
  },
  {
    name: "calendar removal with no account",
    enqueue: (db) => enqueueCalendarRemoval(db, null, ["mtg_1"]),
  },
  {
    name: "calendar removal of no meetings",
    enqueue: (db) => enqueueCalendarRemoval(db, "acc_1", []),
  },
  {
    name: "video jobs for no meetings",
    enqueue: (db) => enqueueVideoJobs(db, { eventId: "evt_1", meetingIds: [] }),
  },
  {
    name: "video jobs whose condition does not hold",
    enqueue: (db) =>
      enqueueVideoJobs(db, {
        eventId: "evt_1",
        meetingIds: ["mtg_1"],
        when: DOES_NOT_HOLD,
      }),
  },
  {
    name: "Outlook removal with no account",
    enqueue: (db) => enqueueOutlookRemoval(db, null, ["AAMk-1"]),
  },
  {
    name: "Outlook removal of no events",
    enqueue: (db) => enqueueOutlookRemoval(db, "acc_1", []),
  },
  {
    name: "a sheet job whose condition does not hold",
    enqueue: (db) => enqueueSheetJob(db, "sheet.sync", "evt_1", DOES_NOT_HOLD),
  },
];

describe("trackQueuedJobs", () => {
  let client: PGlite;
  let db: Database;

  // In the order queued, which is the order their IDs sort in.
  const queuedRows = async () =>
    await db.query.job.findMany({
      columns: { kind: true, payload: true },
      orderBy: { id: "asc" },
    });

  beforeEach(async () => {
    ({ client, db } = await createTestDbWithClient());
  });

  it("calls run once and hands back what it resolved to", async () => {
    const value = { id: "mtg_1" };
    const run = vi.fn(() => Promise.resolve(value));

    const tracked = await trackQueuedJobs(run);

    expect(run).toHaveBeenCalledOnce();
    expect(tracked).toEqual({ queued: false, result: value });
    expect(tracked.result).toBe(value);
  });

  it("hands back the result alongside a queued job", async () => {
    const tracked = await trackQueuedJobs(async () => {
      await enqueueEmail(db, email("a@example.com"));
      return "sent";
    });

    expect(tracked).toEqual({ queued: true, result: "sent" });
  });

  it("rejects with the error run rejected with, even after queuing a job", async () => {
    const error = new Error("[meeting] Not found");

    await expect(trackQueuedJobs(() => Promise.reject(error))).rejects.toBe(
      error
    );
    await expect(
      trackQueuedJobs(async () => {
        await enqueueEmail(db, email("a@example.com"));
        throw error;
      })
    ).rejects.toBe(error);
  });

  it.each(ADDS_ROWS)(
    "counts $name, writing the same rows in one statement",
    async ({ enqueue, rows }) => {
      const query = vi.spyOn(client, "query");

      const { queued } = await trackQueuedJobs(() => enqueue(db));

      expect(queued).toBe(true);
      expect(query).toHaveBeenCalledOnce();
      expect(await queuedRows()).toEqual(rows);
    }
  );

  it.each(ADDS_ROWS)("counts $name inside a transaction", async (added) => {
    const { queued } = await trackQueuedJobs(() =>
      db.transaction(async (tx) => {
        await added.enqueue(tx);
      })
    );

    expect(queued).toBe(true);
    expect(await queuedRows()).toEqual(added.rows);
  });

  it.each(ADDS_ROWS)(
    "still queues $name when nothing is tracking",
    async ({ enqueue, rows }) => {
      await enqueue(db);

      expect(await queuedRows()).toEqual(rows);
    }
  );

  // The Worker's node-postgres reports an insert's size as rowCount; PGlite has affectedRows.
  it.each(ADDS_ROWS)(
    "counts $name on a driver that answers as node-postgres does",
    async ({ enqueue }) => {
      const send = client.query.bind(client);
      vi.spyOn(client, "query").mockImplementation(async (...args) => {
        const { affectedRows, ...answer } = await send(...args);
        const rowCount = affectedRows || answer.rows.length;

        return { ...answer, rowCount } as never;
      });

      const { queued } = await trackQueuedJobs(() => enqueue(db));

      expect(queued).toBe(true);
    }
  );

  it.each(ADDS_NOTHING)("does not count $name", async ({ enqueue }) => {
    const { queued } = await trackQueuedJobs(() => enqueue(db));

    expect(queued).toBe(false);
    expect(await queuedRows()).toEqual([]);
  });

  it.each(["sheet.sync", "excel.sync"] as const)(
    "does not count a %s job skipped because one is already waiting",
    async (kind) => {
      await enqueueSheetJob(db, kind, "evt_1");

      const { queued } = await trackQueuedJobs(() =>
        enqueueSheetJob(db, kind, "evt_1")
      );

      expect(queued).toBe(false);
      expect(await queuedRows()).toHaveLength(1);
    }
  );

  it("still counts a job when a later call adds nothing", async () => {
    const { queued } = await trackQueuedJobs(async () => {
      await enqueueSheetJob(db, "sheet.sync", "evt_1");
      await enqueueSheetJob(db, "sheet.sync", "evt_1");
      await enqueueEmails(db, []);
    });

    expect(queued).toBe(true);
  });

  it("counts a job queued deep in nested calls and a Promise.all", async () => {
    const notify = async (tx: Database) => {
      await tx.query.job.findFirst();
      await Promise.all([
        enqueueEmails(tx, []),
        enqueueVideoJobs(tx, { eventId: "evt_1", meetingIds: ["mtg_1"] }),
        hasDueJobs(tx),
      ]);
    };
    const book = async () => {
      await hasDueJobs(db);
      await db.transaction(async (tx) => {
        await notify(tx);
      });
    };

    const { queued } = await trackQueuedJobs(async () => {
      await Promise.all([book()]);
    });

    expect(queued).toBe(true);
  });

  it("does not count reading data or running jobs already queued", async () => {
    await insertJob(db, {
      kind: "email.send",
      payload: email("good@example.com"),
    });
    await insertJob(db, {
      kind: "email.send",
      payload: email("bad@example.com"),
    });

    const { queued, result } = await trackQueuedJobs(async () => {
      await db.query.job.findMany();
      await hasDueJobs(db);

      return await runEmailJobs(db, ({ to }) =>
        to === "bad@example.com"
          ? Promise.reject(new Error("[resend] 500: Internal error"))
          : Promise.resolve()
      );
    });

    expect(result).toBe(2);
    expect(queued).toBe(false);
  });

  it("starts afresh on each call", async () => {
    await trackQueuedJobs(() => enqueueEmail(db, email("a@example.com")));

    const { queued } = await trackQueuedJobs(() => hasDueJobs(db));

    expect(queued).toBe(false);
  });

  it("keeps a call that queues nothing apart from one that starts and ends within it", async () => {
    const started = Promise.withResolvers<void>();
    const release = Promise.withResolvers<void>();

    const reading = trackQueuedJobs(async () => {
      started.resolve();
      await release.promise;
      await hasDueJobs(db);
    });
    await started.promise;
    const queuing = await trackQueuedJobs(() =>
      enqueueEmail(db, email("a@example.com"))
    );
    release.resolve();

    expect(queuing.queued).toBe(true);
    expect((await reading).queued).toBe(false);
  });

  it("credits a job to the call that queued it, though a later call has started and ended", async () => {
    const started = Promise.withResolvers<void>();
    const release = Promise.withResolvers<void>();

    const queuing = trackQueuedJobs(async () => {
      started.resolve();
      await release.promise;
      await enqueueEmail(db, email("a@example.com"));
    });
    await started.promise;
    const reading = await trackQueuedJobs(() => hasDueJobs(db));
    release.resolve();

    expect(reading.queued).toBe(false);
    expect((await queuing).queued).toBe(true);
  });

  it("keeps a call still open apart from one that queues while both run", async () => {
    const readingStarted = Promise.withResolvers<void>();
    const release = Promise.withResolvers<void>();

    const queuing = trackQueuedJobs(async () => {
      await readingStarted.promise;
      await enqueueEmail(db, email("a@example.com"));
    });
    const reading = trackQueuedJobs(async () => {
      readingStarted.resolve();
      await release.promise;
    });

    expect((await queuing).queued).toBe(true);
    release.resolve();
    expect((await reading).queued).toBe(false);
  });
});
