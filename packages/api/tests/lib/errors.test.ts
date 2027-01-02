import { ORPCError, onError } from "@orpc/server";
import { RPCHandler } from "@orpc/server/fetch";
import { afterEach, describe, expect, it, vi } from "vitest";

import { explainInvalidInput, logUnexpectedError } from "../../src/lib/errors";
import { appRouter } from "../../src/router";
import { contextFor, createTestDb } from "../helpers/db";

describe("explainInvalidInput", () => {
  // As sent by a page opened before guests could choose ranges of time.
  it("asks for a refresh when a page sends what the server no longer takes", async () => {
    const handler = new RPCHandler(appRouter, {
      interceptors: [onError(explainInvalidInput)],
    });

    const { response } = await handler.handle(
      new Request("http://localhost:3000/rpc/guestBooking/submit", {
        body: JSON.stringify({
          json: { slug: "fair", teamIds: [], slotStarts: [] },
        }),
        headers: { "content-type": "application/json" },
        method: "POST",
      }),
      { prefix: "/rpc", context: contextFor(await createTestDb(), null) }
    );

    expect(response?.status).toBe(400);
    expect(await response?.json()).toMatchObject({
      json: {
        code: "BAD_REQUEST",
        message: "That didn't work. Refresh the page and try again.",
      },
    });
  });

  it("leaves other refusals as they are", () => {
    expect(() =>
      explainInvalidInput(new ORPCError("BAD_REQUEST", { message: "Closed" }))
    ).not.toThrow();
  });
});

describe("logUnexpectedError", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("logs an error the code did not mean to throw", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const error = new Error("connection reset");

    logUnexpectedError(error);

    expect(log).toHaveBeenCalledWith(error);
  });

  it("logs a server error", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);

    logUnexpectedError(new ORPCError("INTERNAL_SERVER_ERROR"));

    expect(log).toHaveBeenCalledOnce();
  });

  it.each(["NOT_FOUND", "BAD_REQUEST", "UNAUTHORIZED", "TOO_MANY_REQUESTS"])(
    "skips a deliberate %s",
    (code) => {
      const log = vi
        .spyOn(console, "error")
        .mockImplementation(() => undefined);

      logUnexpectedError(new ORPCError(code));

      expect(log).not.toHaveBeenCalled();
    }
  );
});
