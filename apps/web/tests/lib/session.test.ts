import { QueryObserver } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";
import { currentSession, forgetAccount } from "@/lib/session";
import { createQueryClient } from "@/utils/query-client";

import { cacheAccountData } from "../cached-account";
import { neverSettles } from "../cached-list";
import { signedInAs } from "../session-at-navigation";

const { toastError } = vi.hoisted(() => ({ toastError: vi.fn() }));

vi.mock("sonner", () => ({ toast: { error: toastError } }));

vi.mock("@/lib/auth-client", () => ({
  authClient: { getSession: vi.fn() },
}));

const getSession = vi.mocked(authClient.getSession);

const SECOND = 1000;
const ada = signedInAs("ada@example.com");
const grace = signedInAs("grace@example.com");
const signedOut = { data: null, error: null } as never;
const failed = {
  data: null,
  error: { status: 0, statusText: "Failed to fetch" },
} as never;

beforeEach(() => {
  vi.useFakeTimers();
  getSession.mockReset();
  toastError.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("currentSession", () => {
  it("gives what the server answered", async () => {
    getSession.mockResolvedValue(ada);

    expect(await currentSession(createQueryClient())).toEqual(ada);
    expect(getSession).toHaveBeenCalledOnce();
  });

  it("reuses a signed-in answer within a minute", async () => {
    getSession.mockResolvedValue(ada);
    const queryClient = createQueryClient();

    await currentSession(queryClient);
    await vi.advanceTimersByTimeAsync(59 * SECOND);

    expect(await currentSession(queryClient)).toEqual(ada);
    expect(getSession).toHaveBeenCalledOnce();
  });

  it("asks again a minute after the check, however often it was reused", async () => {
    getSession.mockResolvedValueOnce(ada).mockResolvedValueOnce(grace);
    const queryClient = createQueryClient();

    await currentSession(queryClient);
    await vi.advanceTimersByTimeAsync(40 * SECOND);
    await currentSession(queryClient);
    await vi.advanceTimersByTimeAsync(21 * SECOND);

    expect(await currentSession(queryClient)).toEqual(grace);
    expect(getSession).toHaveBeenCalledTimes(2);
  });

  it("never reuses a signed-out answer", async () => {
    getSession.mockResolvedValueOnce(signedOut).mockResolvedValueOnce(ada);
    const queryClient = createQueryClient();

    expect(await currentSession(queryClient)).toEqual(signedOut);
    expect(await currentSession(queryClient)).toEqual(ada);
  });

  it("never reuses a check that came back with an error, and shows no toast", async () => {
    getSession.mockResolvedValueOnce(failed).mockResolvedValueOnce(ada);
    const queryClient = createQueryClient();

    expect(await currentSession(queryClient)).toEqual(failed);
    expect(await currentSession(queryClient)).toEqual(ada);
    expect(toastError).not.toHaveBeenCalled();
  });

  it("never reuses a check that threw, and shows no toast", async () => {
    getSession
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce(ada);
    const queryClient = createQueryClient();

    await currentSession(queryClient).catch(() => undefined);

    expect(await currentSession(queryClient)).toEqual(ada);
    expect(toastError).not.toHaveBeenCalled();
  });

  it.each([
    ["signed out", signedOut],
    ["failed", failed],
  ])(
    "does not fall back to an expired session when the next check is %s",
    async (_name, answer) => {
      getSession
        .mockResolvedValueOnce(ada)
        .mockResolvedValueOnce(answer)
        .mockResolvedValueOnce(grace);
      const queryClient = createQueryClient();

      await currentSession(queryClient);
      await vi.advanceTimersByTimeAsync(61 * SECOND);

      expect(await currentSession(queryClient)).toEqual(answer);
      expect(await currentSession(queryClient)).toEqual(grace);
    }
  );
});

describe("forgetAccount", () => {
  it("makes the next check ask the server", async () => {
    getSession.mockResolvedValueOnce(ada).mockResolvedValueOnce(grace);
    const queryClient = createQueryClient();

    await currentSession(queryClient);
    forgetAccount(queryClient);

    expect(await currentSession(queryClient)).toEqual(grace);
    expect(getSession).toHaveBeenCalledTimes(2);
  });

  it("leaves no cached query of any kind", async () => {
    getSession.mockResolvedValue(ada);
    const queryClient = createQueryClient();
    await currentSession(queryClient);
    cacheAccountData(queryClient);
    await queryClient.prefetchQuery({
      queryKey: ["guest", "get"],
      queryFn: () => Promise.reject(new Error("Refused")),
      retry: false,
    });
    const stopWatching = new QueryObserver(queryClient, {
      queryKey: ["event", "list"],
      queryFn: neverSettles,
    }).subscribe(() => undefined);

    forgetAccount(queryClient);

    expect(queryClient.getQueryCache().getAll()).toEqual([]);
    stopWatching();
  });

  it("keeps out an answer that was still on its way", async () => {
    const queryClient = createQueryClient();
    let answer = (_events: string[]): void => undefined;
    const loading = queryClient.prefetchQuery({
      queryKey: ["event", "list"],
      queryFn: () =>
        new Promise<string[]>((resolve) => {
          answer = resolve;
        }),
    });

    forgetAccount(queryClient);
    answer(["Ada's event"]);
    await loading;

    expect(queryClient.getQueryCache().getAll()).toEqual([]);
  });

  it("does nothing when nothing is cached", () => {
    const queryClient = createQueryClient();

    expect(() => forgetAccount(queryClient)).not.toThrow();
    expect(queryClient.getQueryCache().getAll()).toEqual([]);
  });

  it("replaces forgetSession", async () => {
    const exported = Object.keys(await import("@/lib/session"));

    expect(exported).toContain("forgetAccount");
    expect(exported).not.toContain("forgetSession");
  });
});
