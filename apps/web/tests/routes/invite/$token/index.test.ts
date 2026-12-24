import { waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";
import { Route } from "@/routes/invite/$token/index";

import { openRoute } from "../../../open-routes";
import { signedInAs } from "../../../session-at-navigation";

const { accept } = vi.hoisted(() => ({ accept: vi.fn() }));

vi.mock("@/utils/orpc", () => ({
  orpc: {
    eventMember: {
      acceptInvite: {
        queryOptions: ({ input }: { input: object }) => ({
          queryKey: ["eventMember", "acceptInvite", input],
          queryFn: () => accept(input),
        }),
      },
    },
  },
}));

vi.mock("@/lib/auth-client", () => ({
  authClient: { getSession: vi.fn(), signOut: vi.fn() },
}));

beforeEach(() => {
  accept.mockReset().mockResolvedValue({ eventId: "evt_1" });
  vi.mocked(authClient.getSession).mockReset();
});

// Organisers see the name of whoever accepts, so it has to be there first.
it("asks somebody with no name for one before accepting, then accepts", async () => {
  vi.mocked(authClient.getSession).mockResolvedValue(
    signedInAs("ada@example.com", "")
  );

  const { queryClient, router } = await openRoute({
    address: "/invite/tok_abc",
    blank: ["/events/$eventId", "/login", "/welcome"],
    id: "/invite/$token/",
    path: "/invite/$token/",
    route: Route,
  });

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/welcome");
  });
  expect(router.state.location.search).toEqual({
    redirect: "/invite/tok_abc",
  });
  expect(accept).not.toHaveBeenCalled();

  vi.mocked(authClient.getSession).mockResolvedValue(
    signedInAs("ada@example.com", "Ada")
  );
  queryClient.removeQueries();
  router.history.push("/invite/tok_abc");

  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/events/evt_1");
  });
  expect(accept).toHaveBeenCalledExactlyOnceWith({ token: "tok_abc" });
});
