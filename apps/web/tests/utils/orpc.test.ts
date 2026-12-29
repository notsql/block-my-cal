import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const RPC = "http://localhost:3000/rpc";
const BATCH = `${RPC}/__batch__`;
const EVENT_ID = "evt_01jh0000000000000000000000";
const MISSING_ID = "evt_01jh0000000000000000000009";

interface Call {
  body?: { json?: { eventId?: string } };
  url: string;
}

// Each call is answered with its own path, and an event that is not there with NOT_FOUND.
const answerTo = ({ body, url }: Call) => {
  if (body?.json?.eventId === MISSING_ID) {
    return {
      body: {
        json: {
          code: "NOT_FOUND",
          defined: false,
          message: "[event] Event not found",
          status: 404,
        },
      },
      status: 404,
    };
  }

  return { body: { json: new URL(url).pathname }, status: 200 };
};

const fetchMock = vi.fn(async (request: Request, _init?: RequestInit) => {
  const body: unknown = await request
    .clone()
    .json()
    .catch(() => undefined);

  if (Array.isArray(body)) {
    return Response.json(
      (body as Call[]).map((call, index) => ({ index, ...answerTo(call) })),
      { status: 207 }
    );
  }

  const answer = answerTo({ body: body as Call["body"], url: request.url });

  return Response.json(answer.body, { status: answer.status });
});

const urls = () => fetchMock.mock.calls.map(([{ url }]) => url).sort();

describe("orpc client", () => {
  beforeEach(() => {
    fetchMock.mockClear();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("sends the CSRF header the server requires", async () => {
    const { client } = await import("@/utils/orpc");

    await client.healthCheck();

    const [request] = fetchMock.mock.calls[0] ?? [];
    expect(request?.headers.get("x-csrf-token")).toBe("orpc");
  });

  it("sends reads started together as one POST, each getting its own result or error", async () => {
    const { client } = await import("@/utils/orpc");

    const [teams, missing, guests] = await Promise.allSettled([
      client.team.list({ eventId: EVENT_ID }),
      client.event.get({ eventId: MISSING_ID }),
      client.guest.list({ eventId: EVENT_ID }),
    ]);

    expect(urls()).toEqual([BATCH]);
    const [request, init] = fetchMock.mock.calls[0] ?? [];
    expect(request?.method).toBe("POST");
    expect(request?.headers.get("x-orpc-batch")).toBe("buffered");
    expect(request?.headers.get("x-csrf-token")).toBe("orpc");
    expect(init?.credentials ?? request?.credentials).toBe("include");
    expect(teams).toMatchObject({ value: "/rpc/team/list" });
    expect(guests).toMatchObject({ value: "/rpc/guest/list" });
    expect(missing).toMatchObject({
      reason: { code: "NOT_FOUND", message: "[event] Event not found" },
    });
  });

  it("keeps writes and other reads out of a batch started at the same moment", async () => {
    const { client } = await import("@/utils/orpc");

    await Promise.all([
      client.team.list({ eventId: EVENT_ID }),
      client.team.create({ eventId: EVENT_ID, name: "Tech" }),
      client.guest.list({ eventId: EVENT_ID }),
      client.team.create({ eventId: EVENT_ID, name: "Design" }),
      client.healthCheck(),
    ]);

    expect(urls()).toEqual([
      BATCH,
      `${RPC}/healthCheck`,
      `${RPC}/team/create`,
      `${RPC}/team/create`,
    ]);
  });
});
