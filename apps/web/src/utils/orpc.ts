import type { AppRouterClient } from "@bmc/api/router";
import { BATCH_PATH, BATCHED_READS } from "@bmc/models/batch";
import { createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import {
  BatchLinkPlugin,
  SimpleCsrfProtectionLinkPlugin,
} from "@orpc/client/plugins";
import { createTanstackQueryUtils } from "@orpc/tanstack-query";

import { ENV } from "@/env";

const TRAILING_SLASH = /\/$/u;

const RPC_URL = `${ENV.VITE_SERVER_URL.replace(TRAILING_SLASH, "")}/rpc`;

const batchedReads = new Set(BATCHED_READS);

const link = new RPCLink({
  url: RPC_URL,
  // Sends the Better Auth session cookie to the API on its own origin.
  fetch: (request, init) => fetch(request, { ...init, credentials: "include" }),
  plugins: [
    // Reads started together share one request, always to the same URL, so the browser's CORS
    // preflight is reused. The server refuses a batch of anything else (see @bmc/api lib/batch).
    new BatchLinkPlugin({
      groups: [
        {
          condition: ({ path }) => batchedReads.has(path.join(".")),
          context: {},
        },
      ],
      mode: "buffered",
      url: `${RPC_URL}${BATCH_PATH}`,
    }),
    // The server refuses procedure calls without this header (see @bmc/api lib/csrf).
    new SimpleCsrfProtectionLinkPlugin(),
  ],
});

export const client: AppRouterClient = createORPCClient(link);

export const orpc = createTanstackQueryUtils(client);
