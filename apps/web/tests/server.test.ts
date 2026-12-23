import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ORIGIN = "https://cal.example.com";
const PRERENDER = { "x-prerender": "1" };

const renderApp = vi.hoisted(() =>
  vi.fn<(request: Request) => Promise<Response>>()
);

vi.mock("@tanstack/react-start/server-entry", () => ({
  default: { fetch: renderApp },
}));

const fetchAsset = vi.fn<(request: Request) => Promise<Response>>();

// Imported after the env is stubbed, so it holds whenever the module reads it.
const send = async (path: string, init?: RequestInit): Promise<Response> => {
  const { default: server } = await import("@/server");

  return server.fetch(new Request(`${ORIGIN}${path}`, init), {
    ASSETS: { fetch: fetchAsset },
  });
};

const getAssetRequest = (): Request => {
  expect(fetchAsset).toHaveBeenCalledTimes(1);

  const [request] = fetchAsset.mock.calls[0] ?? [];

  if (!request) {
    throw new Error("ASSETS was not asked for a file");
  }

  return request;
};

beforeEach(() => {
  vi.resetModules();
  vi.stubEnv("DEV", false);

  fetchAsset.mockReset();
  fetchAsset.mockImplementation(() =>
    Promise.resolve(
      new Response("<p>shell</p>", {
        headers: { "content-type": "text/html", etag: '"v1"' },
      })
    )
  );
  renderApp.mockReset();
  renderApp.mockImplementation(() =>
    Promise.resolve(
      new Response("<p>rendered</p>", { headers: { "x-from": "app" } })
    )
  );
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("a normal request", () => {
  it("answers with the prebuilt shell, without rendering the app", async () => {
    const response = await send("/book/design-chat?date=2026-12-01");

    expect(response.status).toBe(200);
    expect(await response.text()).toBe("<p>shell</p>");
    expect(response.headers.get("content-type")).toBe("text/html");
    expect(response.headers.get("etag")).toBe('"v1"');
    expect(getAssetRequest().url).toBe(`${ORIGIN}/shells/book`);
    expect(renderApp).not.toHaveBeenCalled();
  });

  it("answers an unknown URL with the not-found shell and a 404", async () => {
    const response = await send("/nope");

    expect(response.status).toBe(404);
    expect(await response.text()).toBe("<p>shell</p>");
    expect(response.headers.get("content-type")).toBe("text/html");
    expect(getAssetRequest().url).toBe(`${ORIGIN}/shells/not-found`);
    expect(renderApp).not.toHaveBeenCalled();
  });

  it.each([
    { method: "HEAD" },
    { body: "a=1", method: "POST" },
    { method: "DELETE" },
  ])("asks for the file with a plain GET when sent a $method", async (init) => {
    const response = await send("/login", init);

    const assetRequest = getAssetRequest();

    expect(response.status).toBe(200);
    expect(assetRequest.method).toBe("GET");
    expect(assetRequest.url).toBe(`${ORIGIN}/shells/login`);
  });

  it("answers 304 with no body when the browser's copy is current", async () => {
    fetchAsset.mockResolvedValue(
      new Response(null, { headers: { etag: '"v1"' }, status: 304 })
    );

    const response = await send("/events", {
      headers: { "if-none-match": '"v1"' },
    });

    expect(getAssetRequest().headers.get("if-none-match")).toBe('"v1"');
    expect(response.status).toBe(304);
    expect(await response.text()).toBe("");
  });

  it("always sends the not-found page in full, even to a browser with a copy", async () => {
    const response = await send("/nope", {
      headers: { "if-none-match": '"v1"' },
    });

    expect(getAssetRequest().headers.has("if-none-match")).toBe(false);
    expect(response.status).toBe(404);
    expect(await response.text()).toBe("<p>shell</p>");
  });

  it.each([
    ["/login", 404],
    ["/login", 500],
    ["/nope", 500],
  ])(
    "does not hide a failed file lookup: %s with a %i",
    async (path, status) => {
      fetchAsset.mockResolvedValue(new Response("failed", { status }));

      const response = await send(path);

      expect(response.status).toBe(status);
    }
  );
});

describe("a request from the build", () => {
  it("returns the app's own response and leaves the prebuilt files alone", async () => {
    const response = await send("/login", { headers: PRERENDER });

    expect(response.status).toBe(200);
    expect(await response.text()).toBe("<p>rendered</p>");
    expect(response.headers.get("x-from")).toBe("app");
    expect(renderApp).toHaveBeenCalledTimes(1);
    expect(renderApp.mock.calls[0]?.[0].url).toBe(`${ORIGIN}/login`);
    expect(fetchAsset).not.toHaveBeenCalled();
  });

  // The build refuses to save an error page.
  it("turns the app's 404 into a 200 with the same body and headers", async () => {
    renderApp.mockResolvedValue(
      new Response("<p>missing</p>", {
        headers: { "x-from": "app" },
        status: 404,
      })
    );

    const response = await send("/not-found", { headers: PRERENDER });

    expect(response.status).toBe(200);
    expect(await response.text()).toBe("<p>missing</p>");
    expect(response.headers.get("x-from")).toBe("app");
    expect(fetchAsset).not.toHaveBeenCalled();
  });

  it("passes the app's other errors through", async () => {
    renderApp.mockResolvedValue(new Response("broken", { status: 500 }));

    const response = await send("/login", { headers: PRERENDER });

    expect(response.status).toBe(500);
    expect(await response.text()).toBe("broken");
  });

  it("passes redirects through", async () => {
    renderApp.mockResolvedValue(
      new Response(null, { headers: { location: "/login" }, status: 307 })
    );

    const response = await send("/events", { headers: PRERENDER });

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("/login");
  });
});

describe("in dev, where nothing is prebuilt", () => {
  beforeEach(() => {
    vi.stubEnv("DEV", true);
  });

  it("renders every page with the app", async () => {
    const response = await send("/login");

    expect(response.status).toBe(200);
    expect(await response.text()).toBe("<p>rendered</p>");
    expect(renderApp).toHaveBeenCalledTimes(1);
    expect(fetchAsset).not.toHaveBeenCalled();
  });

  it("keeps the app's 404 for a normal request", async () => {
    renderApp.mockResolvedValue(new Response("missing", { status: 404 }));

    const response = await send("/nope");

    expect(response.status).toBe(404);
    expect(await response.text()).toBe("missing");
    expect(fetchAsset).not.toHaveBeenCalled();
  });

  it("still turns the app's 404 into a 200 for the build", async () => {
    renderApp.mockResolvedValue(new Response("missing", { status: 404 }));

    const response = await send("/not-found", { headers: PRERENDER });

    expect(response.status).toBe(200);
    expect(await response.text()).toBe("missing");
    expect(fetchAsset).not.toHaveBeenCalled();
  });
});
