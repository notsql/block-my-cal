import type { QueryClient } from "@tanstack/react-query";
import { waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";
import { Route } from "@/routes/_auth/route";
import { createQueryClient } from "@/utils/query-client";

import { openRoute } from "../../open-routes";
import { signedInAs } from "../../session-at-navigation";

const { toastError } = vi.hoisted(() => ({ toastError: vi.fn() }));

vi.mock("sonner", () => ({ toast: { error: toastError } }));

vi.mock("@/lib/auth-client", () => ({
  authClient: { getSession: vi.fn() },
}));

const getSession = vi.mocked(authClient.getSession);

const ada = signedInAs("ada@example.com");
const signedOut = { data: null, error: null } as never;
const failed = {
  data: null,
  error: { status: 0, statusText: "Failed to fetch" },
} as never;

const open = async (queryClient: QueryClient): Promise<unknown> => {
  const beforeLoad = Route.options.beforeLoad as unknown as (input: {
    context: { queryClient: QueryClient };
    location: object;
  }) => Promise<unknown>;

  return await beforeLoad({
    context: { queryClient },
    location: {
      hash: "",
      href: "/events",
      pathname: "/events",
      search: {},
      searchStr: "",
    },
  });
};

beforeEach(() => {
  getSession.mockReset();
  toastError.mockReset();
});

describe("signed-in pages", () => {
  it("check the session once across navigations", async () => {
    getSession.mockResolvedValue(ada);
    const queryClient = createQueryClient();

    expect(await open(queryClient)).toEqual({ session: ada });
    expect(await open(queryClient)).toEqual({ session: ada });
    expect(getSession).toHaveBeenCalledOnce();
  });

  it.each([
    ["there is no session", signedOut],
    ["the check returned an error", failed],
  ])(
    "send the visitor to sign in when %s, then ask again next time",
    async (_name, answer) => {
      getSession.mockResolvedValueOnce(answer).mockResolvedValueOnce(ada);
      const queryClient = createQueryClient();

      await expect(open(queryClient)).rejects.toMatchObject({
        options: { to: "/login" },
      });
      expect(toastError).not.toHaveBeenCalled();
      expect(await open(queryClient)).toEqual({ session: ada });
    }
  );

  it.each([
    { name: "", address: "/events" },
    { name: "   ", address: "/events" },
    { name: "", address: "/events?view=week" },
  ])(
    "send somebody whose name is '$name' to give one, then back to $address",
    async ({ name, address }) => {
      getSession.mockResolvedValue(signedInAs("ada@example.com", name));

      const { router } = await openRoute({
        address,
        blank: ["/login", "/welcome"],
        child: "/events",
        id: "/_auth",
        route: Route,
      });

      await waitFor(() => {
        expect(router.state.location.pathname).toBe("/welcome");
      });
      expect(router.state.location.search).toEqual({ redirect: address });
    }
  );
});
