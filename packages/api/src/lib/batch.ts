import { BATCHED_READS } from "@bmc/models/batch";
import { BatchHandlerPlugin } from "@orpc/server/plugins";
import type {
  StandardHandlerOptions,
  StandardHandlerPlugin,
} from "@orpc/server/standard";
import { z } from "zod";

import type { Context } from "../context";

type RootInterceptor = NonNullable<
  StandardHandlerOptions<Context>["rootInterceptors"]
>[number];

const BATCH_HEADER = "x-orpc-batch";
const OUTER_SLASHES = /^\/|\/$/gu;

const batchedCalls = z.array(z.object({ url: z.url() })).min(1);

const readPaths = new Set(
  BATCHED_READS.map((path) => `/${path.replaceAll(".", "/")}`)
);

// Finds the procedure path as oRPC's own handler does, so both always judge the same one.
const isBatchedRead = (url: string, prefix = ""): boolean => {
  const path = new URL(url).pathname
    .replace(prefix, "")
    .replace(OUTER_SLASHES, "");

  return readPaths.has(`/${path}`);
};

const refusal = (status: number, body: string) => ({
  matched: true as const,
  response: { body, headers: {}, status },
});

const guardBatch: RootInterceptor = async (options) => {
  const { prefix, request } = options;

  if (request.headers[BATCH_HEADER] === undefined) {
    return await options.next();
  }

  if (request.method !== "POST") {
    return refusal(405, "A batch must be sent with POST");
  }

  const body = await request.body().catch(() => undefined);
  const calls = batchedCalls.safeParse(body);

  if (!calls.success) {
    return refusal(400, "Invalid batch request");
  }

  if (!calls.data.every(({ url }) => isBatchedRead(url, prefix))) {
    return refusal(400, "This batch holds a call that can't be batched");
  }

  // Always buffered: the server closes the database as soon as it has the response.
  return await options.next({
    ...options,
    request: {
      ...request,
      body: () => Promise.resolve(body),
      headers: { ...request.headers, [BATCH_HEADER]: "buffered" },
    },
  });
};

// Answers several listed reads in one request, and refuses a batch holding anything else before
// any of it runs.
export const batchedReads = (): StandardHandlerPlugin<Context> => {
  const batch = new BatchHandlerPlugin<Context>();

  return {
    order: batch.order,
    init: (options) => {
      batch.init(options);
      options.rootInterceptors?.unshift(guardBatch);
    },
  };
};
