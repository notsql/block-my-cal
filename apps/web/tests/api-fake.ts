import { ORPCError } from "@orpc/client";
import { createTanstackQueryUtils } from "@orpc/tanstack-query";
import type { Mock } from "vitest";
import { vi } from "vitest";

const spies = new Map<string, Mock>();

// The spy behind one procedure, such as `api("form.get")`. It answers with an empty list until
// told otherwise, and sees the input alone, without oRPC's own call options.
export const api = (procedure: string): Mock => {
  const spy = spies.get(procedure) ?? vi.fn().mockResolvedValue([]);
  spies.set(procedure, spy);

  return spy;
};

export const resetApi = (): void => {
  spies.clear();
};

const procedures = (router: string): object =>
  new Proxy(
    {},
    {
      get: (_target, name) =>
        typeof name === "string"
          ? (input: unknown) => api(`${router}.${name}`)(input)
          : undefined,
    }
  );

const client = new Proxy(
  {},
  {
    get: (_target, name) =>
      typeof name === "string" ? procedures(name) : undefined,
  }
);

// Every procedure there is, behind the real query utils, so cache keys are the app's own.
export const apiFake = {
  client,
  orpc: createTanstackQueryUtils(client as never) as unknown,
};

export const refusal = (code: string, message: string) =>
  new ORPCError(code, { message });
