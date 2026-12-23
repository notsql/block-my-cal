import { PRERENDER_HEADER, pageShellFor } from "@/lib/page-shells";

interface Env {
  ASSETS: { fetch: (request: Request) => Promise<Response> };
}

const renderApp = async (request: Request): Promise<Response> => {
  // Loaded only here: the app is ~900 kB, and serving a shell never needs it.
  const { default: app } = await import("@tanstack/react-start/server-entry");
  const response = await app.fetch(request);

  // The build refuses to save an error page, and the not-found shell is one.
  if (request.headers.has(PRERENDER_HEADER) && response.status === 404) {
    return new Response(response.body, { headers: response.headers });
  }

  return response;
};

const serveShell = async (request: Request, env: Env): Promise<Response> => {
  const { pathname } = new URL(request.url);
  const { outputPath, status } = pageShellFor(pathname);
  const headers = new Headers();
  const etag = request.headers.get("If-None-Match");

  // A 304 would hide the 404 status, so the not-found page is always sent in full.
  if (etag && status === 200) {
    headers.set("If-None-Match", etag);
  }

  const shell = await env.ASSETS.fetch(
    new Request(new URL(outputPath, request.url), { headers })
  );

  if (!shell.ok) {
    return shell;
  }

  return new Response(shell.body, { headers: shell.headers, status });
};

export default {
  fetch: (request: Request, env: Env): Promise<Response> => {
    // Nothing is prebuilt in dev.
    if (import.meta.env.DEV || request.headers.has(PRERENDER_HEADER)) {
      return renderApp(request);
    }

    return serveShell(request, env);
  },
};
