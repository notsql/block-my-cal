import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import UserMenu from "@/components/user-menu";
import { authClient } from "@/lib/auth-client";
import { currentSession } from "@/lib/session";
import { createQueryClient } from "@/utils/query-client";

import {
  cacheAccountData,
  holdsAllAccountData,
  watchAccountDataAtNavigation,
} from "../cached-account";
import { renderWithRouter } from "../render-with-router";
import { signedInAs, watchSessionAtNavigation } from "../session-at-navigation";

vi.mock("@/lib/auth-client", () => ({
  authClient: {
    getSession: vi.fn(),
    signOut: vi.fn(),
    useSession: () => ({
      data: { user: { email: "ada@example.com", name: "Ada" } },
      isPending: false,
    }),
  },
}));

const ada = signedInAs("ada@example.com");

beforeEach(() => {
  vi.mocked(authClient.getSession).mockReset();
  vi.mocked(authClient.signOut).mockReset();
});

const signOut = async () => {
  vi.mocked(authClient.getSession)
    .mockResolvedValueOnce(ada)
    .mockResolvedValue({ data: null, error: null } as never);
  const queryClient = createQueryClient();
  await currentSession(queryClient);
  cacheAccountData(queryClient);

  const { router } = renderWithRouter(<UserMenu />, "/events", queryClient);
  const trigger = await screen.findByRole("button", { name: "Ada" });
  const accountDataAtNavigation = watchAccountDataAtNavigation(
    router,
    queryClient
  );
  const sessionAtNavigation = watchSessionAtNavigation(router, queryClient);

  fireEvent.click(trigger);
  fireEvent.click(await screen.findByRole("menuitem", { name: "Sign out" }));

  return { accountDataAtNavigation, queryClient, router, sessionAtNavigation };
};

describe("UserMenu", () => {
  it("forgets everything about the account before leaving for the home page", async () => {
    vi.mocked(authClient.signOut).mockImplementation(async (options) => {
      await options?.fetchOptions?.onSuccess?.({} as never);
      return { data: { success: true }, error: null } as never;
    });

    const { accountDataAtNavigation, router, sessionAtNavigation } =
      await signOut();

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/");
    });
    expect(accountDataAtNavigation()).toEqual([]);
    expect(await sessionAtNavigation()).toBeUndefined();
  });

  it("stays put and keeps the cache when signing out fails", async () => {
    const error = { status: 500, statusText: "Internal Server Error" };
    vi.mocked(authClient.signOut).mockImplementation(async (options) => {
      await options?.fetchOptions?.onError?.({ error } as never);
      return { data: null, error } as never;
    });

    const { queryClient, router } = await signOut();
    await vi.mocked(authClient.signOut).mock.results[0]?.value;

    expect(authClient.signOut).toHaveBeenCalledOnce();
    expect(holdsAllAccountData(queryClient)).toBe(true);
    expect(await currentSession(queryClient)).toEqual(ada);
    expect(router.state.location.pathname).toBe("/events");
  });
});
