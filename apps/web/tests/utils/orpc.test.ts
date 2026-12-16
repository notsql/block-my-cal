import { afterEach, describe, expect, it, vi } from "vitest";

describe("orpc client", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("sends the CSRF header the server requires", async () => {
    vi.stubEnv("VITE_SERVER_URL", "http://localhost:3000");
    const fetchMock = vi.fn(
      async (_request: Request) =>
        await Promise.resolve(Response.json({ json: "OK" }))
    );
    vi.stubGlobal("fetch", fetchMock);
    const { client } = await import("@/utils/orpc");

    await client.healthCheck();

    const [request] = fetchMock.mock.calls[0] ?? [];
    expect(request?.headers.get("x-csrf-token")).toBe("orpc");
  });
});
