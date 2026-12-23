import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";
import { currentSession } from "@/lib/session";
import { LoginPanel } from "@/routes/login/-components/login-panel";
import { createQueryClient } from "@/utils/query-client";

import {
  cacheAccountData,
  holdsAllAccountData,
  watchAccountDataAtNavigation,
} from "../../../cached-account";
import { renderWithRouter } from "../../../render-with-router";
import {
  signedInAs,
  watchSessionAtNavigation,
} from "../../../session-at-navigation";

vi.mock("@/lib/auth-client", () => ({
  authClient: {
    getSession: vi.fn(),
    signIn: { email: vi.fn() },
    signUp: { email: vi.fn() },
  },
}));

describe("LoginPanel", () => {
  it("signs in by default", async () => {
    renderWithRouter(<LoginPanel mode="signin" />);

    await screen.findByRole("heading", { name: "Sign in" });
    screen.getByRole("link", { name: "Create an account" });
    screen.getByLabelText("Email");
    screen.getByLabelText("Password");
  });

  it("creates an account when asked to", async () => {
    renderWithRouter(<LoginPanel mode="signup" />);

    await screen.findByRole("heading", { name: "Create your account" });
    screen.getByLabelText("Name");
    screen.getByRole("link", { name: "Sign in instead" });
  });

  it("points new accounts to the terms and privacy policy", async () => {
    renderWithRouter(<LoginPanel mode="signup" />);

    const terms = await screen.findByRole("link", { name: "Terms of service" });
    const privacy = screen.getByRole("link", { name: "Privacy policy" });

    expect(terms.getAttribute("href")).toBe("/terms");
    expect(privacy.getAttribute("href")).toBe("/privacy");
  });

  it("names the button for what it does", async () => {
    renderWithRouter(<LoginPanel mode="signup" />);

    const button = await screen.findByRole("button", {
      name: "Create account",
    });

    expect(button.getAttribute("type")).toBe("submit");
  });

  const signInFailing = async (error: {
    message?: string;
    statusText: string;
  }) => {
    vi.mocked(authClient.signIn.email).mockImplementationOnce(
      async (_body, options) => {
        await options?.onError?.({ error } as never);
        return { data: null, error } as never;
      }
    );
    renderWithRouter(<LoginPanel mode="signin" />);

    fireEvent.change(await screen.findByLabelText("Email"), {
      target: { value: "nobody@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "wrong-password" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    return await screen.findByRole("alert");
  };

  it("shows the server's reason when sign-in is refused", async () => {
    const alert = await signInFailing({
      message: "Invalid email or password",
      statusText: "Unauthorized",
    });

    expect(alert.textContent).toBe("Invalid email or password");
  });

  it("never shows a raw HTTP status when the server gives no reason", async () => {
    const alert = await signInFailing({ statusText: "Not Found" });

    expect(alert.textContent).toBe(
      "We couldn't reach notcal. Check your connection and try again."
    );
  });

  it("returns to where the visitor came from after signing in", async () => {
    vi.mocked(authClient.signIn.email).mockImplementationOnce(
      async (_body, options) => {
        await options?.onSuccess?.({} as never);
        return { data: null, error: null } as never;
      }
    );
    const { router } = renderWithRouter(
      <LoginPanel mode="signin" redirect="/invite/tok_abc" />
    );

    fireEvent.change(await screen.findByLabelText("Email"), {
      target: { value: "ada@example.com" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "correct-horse" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/invite/tok_abc");
    });
  });

  it.each([
    {
      name: "signing in",
      mode: "signin",
      call: "signIn",
      button: "Sign in",
      redirect: undefined,
      lands: "/events",
    },
    {
      name: "signing in with a return path",
      mode: "signin",
      call: "signIn",
      button: "Sign in",
      redirect: "/invite/tok_abc",
      lands: "/invite/tok_abc",
    },
    {
      name: "signing up",
      mode: "signup",
      call: "signUp",
      button: "Create account",
      redirect: undefined,
      lands: "/events",
    },
  ] as const)(
    "never shows the previous person's session or data after $name",
    async ({ mode, call, button, redirect, lands }) => {
      vi.mocked(authClient.getSession)
        .mockReset()
        .mockResolvedValueOnce(signedInAs("ada@example.com"))
        .mockResolvedValue(signedInAs("grace@example.com"));
      vi.mocked(authClient[call].email).mockImplementationOnce((async (
        _body: unknown,
        options?: { onSuccess?: (context: never) => unknown }
      ) => {
        await options?.onSuccess?.({} as never);
        return { data: {}, error: null };
      }) as never);
      const queryClient = createQueryClient();
      await currentSession(queryClient);
      cacheAccountData(queryClient);

      const { router } = renderWithRouter(
        <LoginPanel mode={mode} redirect={redirect} />,
        "/login",
        queryClient
      );
      const email = await screen.findByLabelText("Email");
      const accountDataAtNavigation = watchAccountDataAtNavigation(
        router,
        queryClient
      );
      const sessionAtNavigation = watchSessionAtNavigation(router, queryClient);

      if (mode === "signup") {
        fireEvent.change(screen.getByLabelText("Name"), {
          target: { value: "Grace" },
        });
      }
      fireEvent.change(email, { target: { value: "grace@example.com" } });
      fireEvent.change(screen.getByLabelText("Password"), {
        target: { value: "correct-horse" },
      });
      fireEvent.click(screen.getByRole("button", { name: button }));

      await waitFor(() => {
        expect(router.state.location.pathname).toBe(lands);
      });
      expect(accountDataAtNavigation()).toEqual([]);
      expect(await sessionAtNavigation()).toBe("grace@example.com");
    }
  );

  it.each([
    { name: "signing in", mode: "signin", call: "signIn", button: "Sign in" },
    {
      name: "signing up",
      mode: "signup",
      call: "signUp",
      button: "Create account",
    },
  ] as const)(
    "stays put and keeps the cache when $name fails",
    async ({ mode, call, button }) => {
      const ada = signedInAs("ada@example.com");
      vi.mocked(authClient.getSession)
        .mockReset()
        .mockResolvedValueOnce(ada)
        .mockResolvedValue(signedInAs("grace@example.com"));
      const error = { message: "Not allowed", statusText: "Forbidden" };
      vi.mocked(authClient[call].email).mockImplementationOnce((async (
        _body: unknown,
        options?: { onError?: (context: never) => unknown }
      ) => {
        await options?.onError?.({ error } as never);
        return { data: null, error };
      }) as never);
      const queryClient = createQueryClient();
      await currentSession(queryClient);
      cacheAccountData(queryClient);

      const { router } = renderWithRouter(
        <LoginPanel mode={mode} />,
        "/login",
        queryClient
      );
      const email = await screen.findByLabelText("Email");

      if (mode === "signup") {
        fireEvent.change(screen.getByLabelText("Name"), {
          target: { value: "Grace" },
        });
      }
      fireEvent.change(email, { target: { value: "grace@example.com" } });
      fireEvent.change(screen.getByLabelText("Password"), {
        target: { value: "correct-horse" },
      });
      fireEvent.click(screen.getByRole("button", { name: button }));
      await screen.findByRole("alert");

      expect(holdsAllAccountData(queryClient)).toBe(true);
      expect(await currentSession(queryClient)).toEqual(ada);
      expect(router.state.location.pathname).toBe("/login");
    }
  );

  it("keeps the return path when switching to sign-up", async () => {
    renderWithRouter(<LoginPanel mode="signin" redirect="/invite/tok_abc" />);

    const link = await screen.findByRole("link", { name: "Create an account" });

    expect(link.getAttribute("href")).toBe(
      "/login?mode=signup&redirect=%2Finvite%2Ftok_abc"
    );
  });
});
