import type { QueryClient } from "@tanstack/react-query";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createElement } from "react";
import { expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";
import { currentSession } from "@/lib/session";
import { Route } from "@/routes/login/index";
import { createQueryClient } from "@/utils/query-client";

import { signedInAs } from "../../session-at-navigation";

vi.mock("@/lib/auth-client", () => ({
  authClient: {
    getSession: vi.fn(),
    emailOtp: { sendVerificationOtp: vi.fn() },
    signIn: { emailOtp: vi.fn(), social: vi.fn() },
  },
}));

const PASSWORD = /password/iu;

it("asks the server on the sign-in page even while a session is remembered", async () => {
  vi.mocked(authClient.getSession)
    .mockResolvedValueOnce(signedInAs("ada@example.com"))
    .mockResolvedValueOnce({ data: null, error: null } as never);
  const queryClient = createQueryClient();
  const beforeLoad = Route.options.beforeLoad as unknown as (input: {
    context: { queryClient: QueryClient };
    search: object;
  }) => Promise<void>;

  await currentSession(queryClient);
  await beforeLoad({ context: { queryClient }, search: {} });

  expect(authClient.getSession).toHaveBeenCalledTimes(2);
});

// The real page at a real address, so the search params go through the route's own validation.
const openLogin = async (path: string) => {
  vi.mocked(authClient.getSession).mockResolvedValue({
    data: null,
    error: null,
  } as never);
  const rootRoute = createRootRoute();
  const loginRoute = Route.update({
    id: "/login/",
    path: "/login/",
    getParentRoute: () => rootRoute,
  } as never);
  const queryClient = createQueryClient();
  const router = createRouter({
    routeTree: rootRoute.addChildren([loginRoute as never]),
    history: createMemoryHistory({ initialEntries: [path] }),
    context: { queryClient } as never,
  });

  render(
    createElement(
      QueryClientProvider,
      { client: queryClient },
      createElement(RouterProvider, { router } as never)
    )
  );
  await screen.findByRole("heading", {
    name: "Sign in or create an account",
  });
};

it("explains the error in the address", async () => {
  await openLogin("/login?error=account_not_linked");

  const alert = await screen.findByRole("alert");

  expect(alert.textContent).toBe(
    "You already have a notcal account with this email. Use an emailed code, or sign in the way you did before."
  );
});

it.each(["/login", "/login?error=42", "/login?error=%5B%22a%22%5D"])(
  "offers a code, Google and Microsoft, with no password and no alert, at %s",
  async (path) => {
    await openLogin(path);

    screen.getByRole("button", { name: "Email me a code" });
    screen.getByRole("button", { name: "Continue with Google" });
    screen.getByRole("button", { name: "Continue with Microsoft" });
    expect(screen.queryByRole("alert")).toBeNull();
    expect(document.body.textContent).not.toMatch(PASSWORD);
  }
);

// Links from before there was one page for new and returning people.
it.each(["signup", "signin"])(
  "still opens an old link with mode=%s and keeps its redirect",
  async (mode) => {
    vi.mocked(authClient.signIn.social).mockReturnValue(
      new Promise(() => undefined) as never
    );
    await openLogin(`/login?mode=${mode}&redirect=%2Finvite%2Ftok_abc`);

    fireEvent.click(
      screen.getByRole("button", { name: "Continue with Google" })
    );

    await waitFor(() => {
      expect(authClient.signIn.social).toHaveBeenLastCalledWith(
        expect.objectContaining({
          callbackURL: `${window.location.origin}/invite/tok_abc`,
        })
      );
    });
  }
);
