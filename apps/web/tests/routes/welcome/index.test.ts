import { screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";
import { Route } from "@/routes/welcome/index";

import { openRoute } from "../../open-routes";
import { signedInAs } from "../../session-at-navigation";

vi.mock("@/lib/auth-client", () => ({
  authClient: { getSession: vi.fn(), updateUser: vi.fn() },
}));

const getSession = vi.mocked(authClient.getSession);

const openWelcome = async (address: string) =>
  await openRoute({
    address,
    blank: ["/events", "/invite/$token", "/login"],
    id: "/welcome/",
    path: "/welcome/",
    route: Route,
  });

beforeEach(() => {
  getSession.mockReset();
});

describe("the welcome page", () => {
  it("asks a signed-in person with no name for one", async () => {
    getSession.mockResolvedValue(signedInAs("ada@example.com", ""));

    const { router } = await openWelcome("/welcome");

    await screen.findByRole("heading", { name: "What's your name?" });
    expect(router.state.location.pathname).toBe("/welcome");
  });

  it.each([
    { address: "/welcome", search: {} },
    {
      address: "/welcome?redirect=%2Finvite%2Ftok_abc",
      search: { redirect: "/invite/tok_abc" },
    },
    { address: "/welcome?redirect=%2F%2Fevil.com", search: {} },
  ])(
    "sends a signed-out visitor at $address to sign in",
    async ({ address, search }) => {
      getSession.mockResolvedValue({ data: null, error: null } as never);

      const { router } = await openWelcome(address);

      await waitFor(() => {
        expect(router.state.location.pathname).toBe("/login");
      });
      expect(router.state.location.search).toEqual(search);
    }
  );

  it.each([
    { address: "/welcome", lands: "/events" },
    {
      address: "/welcome?redirect=%2Finvite%2Ftok_abc",
      lands: "/invite/tok_abc",
    },
    { address: "/welcome?redirect=%2F%2Fevil.com", lands: "/events" },
    { address: "/welcome?redirect=https%3A%2F%2Fevil.com", lands: "/events" },
  ])(
    "sends somebody who has a name straight on from $address to $lands",
    async ({ address, lands }) => {
      getSession.mockResolvedValue(signedInAs("ada@example.com", "Ada"));

      const { router } = await openWelcome(address);

      await waitFor(() => {
        expect(router.state.location.pathname).toBe(lands);
      });
    }
  );
});
