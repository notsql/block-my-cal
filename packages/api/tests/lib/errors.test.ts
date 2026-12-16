import { ORPCError } from "@orpc/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { logUnexpectedError } from "../../src/lib/errors";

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
