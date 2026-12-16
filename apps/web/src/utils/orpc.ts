import type { AppRouterClient } from "@bmc/api/router";
import { createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import { SimpleCsrfProtectionLinkPlugin } from "@orpc/client/plugins";
import { createTanstackQueryUtils } from "@orpc/tanstack-query";

import { ENV } from "@/env";

const TRAILING_SLASH = /\/$/u;

const link = new RPCLink({
  url: `${ENV.VITE_SERVER_URL.replace(TRAILING_SLASH, "")}/rpc`,
  // Sends the Better Auth session cookie to the API on its own origin.
  fetch: (request, init) => fetch(request, { ...init, credentials: "include" }),
  // The server refuses procedure calls without this header (see @bmc/api lib/csrf).
  plugins: [new SimpleCsrfProtectionLinkPlugin()],
});

export const client: AppRouterClient = createORPCClient(link);

export const orpc = createTanstackQueryUtils(client);
