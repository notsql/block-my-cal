import type { Database } from "@bmc/db";
import { eventMember } from "@bmc/db/schema/event-member";
import { BATCH_PATH, BATCHED_READS } from "@bmc/models/batch";
import { RPCHandler } from "@orpc/server/fetch";
import { beforeEach, describe, expect, it } from "vitest";

import { batchedReads } from "../../src/lib/batch";
import { csrfProtection } from "../../src/lib/csrf";
import { appRouter } from "../../src/router";
import type { TestUser } from "../helpers/db";
import {
  contextFor,
  createTestDb,
  createUser,
  insertEvent,
  insertMember,
  insertTeam,
} from "../helpers/db";

const SERVER = "http://localhost:3000";
const BATCH_URL = `${SERVER}/rpc${BATCH_PATH}`;
const CSRF = { "x-csrf-token": "orpc" };
const JSON_TYPE = /^application\/json/u;

const handler = new RPCHandler(appRouter, {
  plugins: [batchedReads(), csrfProtection()],
});

interface Call {
  body?: { json: unknown };
  method?: string;
  url: string;
}

interface Answer {
  body: unknown;
  index: number;
  status?: number;
}

// `path` is what follows the RPC prefix, exactly as sent.
const callTo = (path: string, input: object = {}): Call => ({
  body: { json: input },
  url: `${SERVER}/rpc/${path}`,
});

const post = (
  url: string,
  body: unknown,
  headers: Record<string, string> = CSRF
) =>
  new Request(url, {
    body: JSON.stringify(body),
    headers: { "content-type": "application/json", ...headers },
    method: "POST",
  });

const batchOf = (
  calls: Call[],
  { headers = CSRF, mode = "buffered", url = BATCH_URL } = {}
) => post(url, calls, { ...headers, "x-orpc-batch": mode });

describe("batchedReads", () => {
  let db: Database;
  let alice: TestUser;
  let eventId: string;
  let othersEventId: string;

  beforeEach(async () => {
    db = await createTestDb();
    alice = await createUser(db, "alice");
    eventId = (await insertEvent(db)).id;
    othersEventId = (await insertEvent(db)).id;
    await insertMember(db, {
      eventId,
      user: alice,
      role: "organiser",
      status: "active",
    });
    await insertTeam(db, eventId, "Tech");
  });

  const send = async (request: Request): Promise<Response> => {
    const { response } = await handler.handle(request, {
      prefix: "/rpc",
      context: contextFor(db, alice),
    });

    if (response === undefined) {
      throw new Error("No response");
    }

    return response;
  };

  const teamNames = async () =>
    (await db.query.team.findMany()).map(({ name }) => name);

  it("covers these reads and nothing else", () => {
    expect(BATCH_PATH).toBe("/__batch__");
    expect([...BATCHED_READS].sort()).toEqual([
      "availabilityBlock.list",
      "connection.list",
      "event.get",
      "event.list",
      "eventMember.list",
      "form.get",
      "guest.list",
      "meeting.list",
      "meeting.listMine",
      "meetingEdit.options",
      "room.list",
      "team.list",
    ]);
  });

  it("answers each read as a separate call would, one failing among them", async () => {
    const calls = [
      callTo("team/list", { eventId }),
      callTo("event/get", { eventId: othersEventId }),
      callTo("event/get", { eventId }),
    ];
    const separate = await Promise.all(
      calls.map(async ({ body, url }, index) => {
        const response = await send(post(url, body));

        return {
          body: await response.json(),
          index,
          status: response.status,
        };
      })
    );
    expect(separate.map(({ status }) => status)).toEqual([200, 404, 200]);

    const response = await send(batchOf(calls));
    const answers = (await response.json()) as Answer[];

    expect(
      answers
        .map(({ body, index, status = response.status }) => ({
          body,
          index,
          status,
        }))
        .sort((a, b) => a.index - b.index)
    ).toEqual(separate);
  });

  it("answers a host's batch, refusing only the reads kept for organisers", async () => {
    await db.update(eventMember).set({ role: "host" });

    const response = await send(
      batchOf([
        callTo("meeting/list", { eventId }),
        callTo("meetingEdit/options", { eventId }),
        callTo("team/list", { eventId }),
      ])
    );
    const answers = (await response.json()) as Answer[];

    expect(
      answers
        .toSorted((a, b) => a.index - b.index)
        .map(({ status = response.status }) => status)
    ).toEqual([403, 403, 200]);
  });

  it.each([
    ["a write", "team/create"],
    ["a write with a trailing slash", "team/create/"],
    [
      "a write with a listed read in its query string",
      "team/create?/team/list",
    ],
    ["a write with an encoded letter", "team/%63reate"],
    ["a write reached through a listed read", "team/list/../create"],
    ["a write reached through an encoded step up", "team/list/%2e%2e/create"],
    ["a read that is not listed", "healthCheck"],
    ["another batch", "__batch__"],
  ])("refuses the whole batch when it holds %s", async (_what, path) => {
    const response = await send(
      batchOf([
        callTo("team/list", { eventId }),
        callTo(path, { eventId, name: "Sneaked in" }),
      ])
    );

    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(response.status).toBeLessThan(500);
    expect(await response.text()).not.toContain("Tech");
    expect(await teamNames()).toEqual(["Tech"]);
  });

  it("refuses a batched write whatever address or method the batch uses", async () => {
    const calls = [
      callTo("team/list", { eventId }),
      callTo("team/create", { eventId, name: "Sneaked in" }),
    ];
    const inQuery = new URL(BATCH_URL);
    inQuery.searchParams.set(
      "batch",
      JSON.stringify(calls.map((call) => ({ ...call, method: "POST" })))
    );

    const responses = [
      await send(batchOf(calls, { url: `${SERVER}/rpc/team/list` })),
      await send(
        new Request(inQuery, {
          headers: { ...CSRF, "x-orpc-batch": "buffered" },
        })
      ),
    ];

    for (const { status } of responses) {
      expect(status).toBeGreaterThanOrEqual(400);
      expect(status).toBeLessThan(500);
    }
    expect(await teamNames()).toEqual(["Tech"]);
  });

  // The server closes the database as soon as it has the response.
  it("has every answer ready even when a streamed batch is asked for", async () => {
    const response = await send(
      batchOf(
        [callTo("team/list", { eventId }), callTo("event/get", { eventId })],
        { mode: "streaming" }
      )
    );

    expect(response.headers.get("content-type")).toMatch(JSON_TYPE);
    expect(await response.json()).toHaveLength(2);
  });

  it("answers no batched call that lacks the CSRF header", async () => {
    const response = await send(
      batchOf(
        [callTo("team/list", { eventId }), callTo("event/get", { eventId })],
        { headers: {} as typeof CSRF }
      )
    );
    const text = await response.text();

    expect(text).not.toContain("Tech");
    expect(text).not.toContain("Committee interviews");
  });

  it("refuses more than ten calls at once", async () => {
    const calls = Array.from({ length: 11 }, () =>
      callTo("team/list", { eventId })
    );

    expect((await send(batchOf(calls))).status).toBe(413);
    expect((await send(batchOf(calls.slice(1)))).ok).toBe(true);
  });
});
