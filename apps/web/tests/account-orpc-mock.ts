import { ORPCError } from "@orpc/client";
import { createTanstackQueryUtils } from "@orpc/tanstack-query";
import { vi } from "vitest";

// One spy per account procedure, behind the real query utils, so cache keys are the app's own.
export const calls = {
  delete: vi.fn(),
  deletion: vi.fn(),
  logins: vi.fn(),
  unlink: vi.fn(),
};

const other = vi.fn();

export const orpcMock = {
  orpc: createTanstackQueryUtils({
    account: calls,
    connection: { list: other },
    event: { get: other, list: other },
  } as never),
};

export const loginFixture = (overrides: object = {}) => ({
  id: "acc_google",
  provider: "google",
  email: "ada@example.com",
  canUnlink: true,
  events: [],
  ...overrides,
});

export const loginsAnswer = (logins: object[], recentSignIn = true) => ({
  logins,
  recentSignIn,
});

export const deletionAnswer = (overrides: object = {}) => ({
  leaves: [],
  recentSignIn: true,
  soleOrganiserOf: [],
  ...overrides,
});

// Somebody with one Google login and no events, whose changes all succeed.
export const resetCalls = () => {
  calls.logins.mockReset().mockResolvedValue(loginsAnswer([loginFixture()]));
  calls.deletion.mockReset().mockResolvedValue(deletionAnswer());
  calls.unlink.mockReset().mockResolvedValue(undefined);
  calls.delete.mockReset().mockResolvedValue(undefined);
};

export const refusal = (code: string, message: string) =>
  new ORPCError(code, { message: `[account] ${message}` });

export const signInAgain = () =>
  refusal("PRECONDITION_FAILED", "Sign in again to do this");
