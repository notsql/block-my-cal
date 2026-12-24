import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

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
    signIn: { email: vi.fn(), social: vi.fn() },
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

const UNREACHABLE =
  "We couldn't reach notcal. Check your connection and try again.";

const PROVIDERS = [
  { provider: "google", label: "Google", other: "Microsoft" },
  { provider: "microsoft", label: "Microsoft", other: "Google" },
] as const;

const isDisabled = (name: string): boolean =>
  screen.getByRole<HTMLButtonElement>("button", { name }).disabled;

const neverSettles = (): never => new Promise(() => undefined) as never;

const fillInAndSignIn = () => {
  fireEvent.change(screen.getByLabelText("Email"), {
    target: { value: "ada@example.com" },
  });
  fireEvent.change(screen.getByLabelText("Password"), {
    target: { value: "correct-horse" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
};

describe("LoginPanel with Google and Microsoft", () => {
  beforeEach(() => {
    vi.mocked(authClient.signIn.email).mockReset();
    vi.mocked(authClient.signIn.social)
      .mockReset()
      .mockImplementation(neverSettles);
  });

  it.each(["signin", "signup"] as const)(
    "offers both below the email form in %s mode",
    async (mode) => {
      renderWithRouter(<LoginPanel mode={mode} />);

      const google = await screen.findByRole("button", {
        name: "Continue with Google",
      });
      const microsoft = screen.getByRole("button", {
        name: "Continue with Microsoft",
      });
      const separator = screen.getByText("or");
      const password = screen.getByLabelText("Password");

      const inPageOrder = [...document.querySelectorAll("*")].filter(
        (element) =>
          [google, microsoft, separator, password].includes(
            element as HTMLElement
          )
      );
      expect(inPageOrder.slice(0, 2)).toEqual([password, separator]);
    }
  );

  describe.each(PROVIDERS)("$label", ({ provider, label, other }) => {
    it.each([
      {
        name: "to events by default",
        mode: "signin",
        redirect: undefined,
        lands: "/events",
        search: { mode: "signin" },
      },
      {
        name: "to the return path",
        mode: "signup",
        redirect: "/invite/tok_abc?from=email&step=2",
        lands: "/invite/tok_abc?from=email&step=2",
        search: {
          mode: "signup",
          redirect: "/invite/tok_abc?from=email&step=2",
        },
      },
    ] as const)(
      "opens and comes back $name",
      async ({ mode, redirect, lands, search }) => {
        renderWithRouter(<LoginPanel mode={mode} redirect={redirect} />);

        fireEvent.click(
          await screen.findByRole("button", { name: `Continue with ${label}` })
        );

        await waitFor(() => {
          expect(authClient.signIn.social).toHaveBeenCalledTimes(1);
        });
        const [body] = vi.mocked(authClient.signIn.social).mock.calls[0] ?? [];
        expect(body).toEqual({
          provider,
          callbackURL: `${window.location.origin}${lands}`,
          errorCallbackURL: expect.any(String),
          additionalParams: { prompt: "select_account" },
        });
        const errorUrl = new URL(body?.errorCallbackURL ?? "");
        expect(errorUrl.origin).toBe(window.location.origin);
        expect(errorUrl.pathname).toBe("/login");
        expect(Object.fromEntries(errorUrl.searchParams)).toEqual(search);
      }
    );

    it("says it is opening and disables both buttons meanwhile", async () => {
      renderWithRouter(<LoginPanel mode="signin" />);

      fireEvent.click(
        await screen.findByRole("button", { name: `Continue with ${label}` })
      );

      await screen.findByRole("button", { name: `Opening ${label}…` });
      expect(isDisabled(`Opening ${label}…`)).toBe(true);
      expect(isDisabled(`Continue with ${other}`)).toBe(true);
    });

    it("stays that way once the call succeeds, while the browser leaves", async () => {
      const opened = Promise.resolve({
        data: { redirect: true, url: "https://provider.test/authorize" },
        error: null,
      });
      vi.mocked(authClient.signIn.social).mockReturnValue(opened as never);
      renderWithRouter(<LoginPanel mode="signin" />);

      fireEvent.click(
        await screen.findByRole("button", { name: `Continue with ${label}` })
      );
      await waitFor(() => {
        expect(authClient.signIn.social).toHaveBeenCalledTimes(1);
      });
      // Lets the panel react to the answer before looking.
      await act(async () => {
        await opened;
      });

      expect(isDisabled(`Opening ${label}…`)).toBe(true);
      expect(isDisabled(`Continue with ${other}`)).toBe(true);
    });

    // Back from the provider can restore the page exactly as it was left.
    it("can be tried again when the browser comes back to the page", async () => {
      const opened = Promise.resolve({
        data: { redirect: true, url: "https://provider.test/authorize" },
        error: null,
      });
      vi.mocked(authClient.signIn.social).mockReturnValue(opened as never);
      renderWithRouter(<LoginPanel mode="signin" />);
      fireEvent.click(
        await screen.findByRole("button", { name: `Continue with ${label}` })
      );
      await screen.findByRole("button", { name: `Opening ${label}…` });
      await act(async () => {
        await opened;
      });

      fireEvent(
        window,
        Object.assign(new Event("pageshow"), { persisted: true })
      );

      await screen.findByRole("button", { name: `Continue with ${label}` });
      expect(isDisabled(`Continue with ${label}`)).toBe(false);
      expect(isDisabled(`Continue with ${other}`)).toBe(false);
    });

    it.each([
      {
        name: "the server's reason",
        settle: () =>
          Promise.resolve({
            data: null,
            error: { message: "Too many attempts", statusText: "Slow down" },
          }),
        message: "Too many attempts",
      },
      {
        name: "a plain message when the server gives no reason",
        settle: () =>
          Promise.resolve({ data: null, error: { statusText: "Not Found" } }),
        message: UNREACHABLE,
      },
      {
        name: "a plain message, not the browser's, when the request fails",
        settle: () => Promise.reject(new TypeError("Failed to fetch")),
        message: UNREACHABLE,
      },
    ])("shows $name and lets them try again", async ({ settle, message }) => {
      vi.mocked(authClient.signIn.social).mockImplementation(settle as never);
      renderWithRouter(<LoginPanel mode="signin" />);

      fireEvent.click(
        await screen.findByRole("button", { name: `Continue with ${label}` })
      );

      const alert = await screen.findByRole("alert");
      expect(alert.textContent).toBe(message);
      await screen.findByRole("button", { name: `Continue with ${label}` });
      expect(isDisabled(`Continue with ${label}`)).toBe(false);
      expect(isDisabled(`Continue with ${other}`)).toBe(false);
    });

    it("clears the alert it arrived with on a new attempt", async () => {
      renderWithRouter(<LoginPanel error="access_denied" mode="signin" />);
      await screen.findByRole("alert");

      fireEvent.click(
        screen.getByRole("button", { name: `Continue with ${label}` })
      );

      await waitFor(() => {
        expect(screen.queryByRole("alert")).toBeNull();
      });
    });
  });

  it.each([
    {
      error: "account_not_linked",
      message:
        "You already have a notcal account with this email. Sign in the way you did before.",
    },
    {
      error: "access_denied",
      message: "Sign-in was cancelled. Try again when you're ready.",
    },
    {
      error: "email_not_found",
      message:
        "That account didn't share an email address. Try another way to sign in.",
    },
    {
      error: "state_mismatch",
      message:
        "We couldn't sign you in. Try again, or use your email and password.",
    },
    // A name every object inherits, so a plain lookup would find something.
    {
      error: "constructor",
      message:
        "We couldn't sign you in. Try again, or use your email and password.",
    },
  ])("explains $error on arrival", async ({ error, message }) => {
    renderWithRouter(<LoginPanel error={error} mode="signin" />);

    const alert = await screen.findByRole("alert");

    expect(alert.textContent).toBe(message);
  });

  it("clears the alert it arrived with when signing in by email", async () => {
    vi.mocked(authClient.signIn.email).mockImplementation(neverSettles);
    renderWithRouter(<LoginPanel error="access_denied" mode="signin" />);
    await screen.findByRole("alert");

    fillInAndSignIn();

    await waitFor(() => {
      expect(screen.queryByRole("alert")).toBeNull();
    });
    expect(authClient.signIn.email).toHaveBeenCalledTimes(1);
  });

  it("clears a failed email attempt when a provider is tried", async () => {
    vi.mocked(authClient.signIn.email).mockImplementation((async (
      _body: unknown,
      options?: { onError?: (context: never) => unknown }
    ) => {
      const error = { message: "Invalid email or password", statusText: "" };
      await options?.onError?.({ error } as never);
      return { data: null, error };
    }) as never);
    renderWithRouter(<LoginPanel mode="signin" />);
    await screen.findByLabelText("Email");
    fillInAndSignIn();
    await screen.findByRole("alert");

    fireEvent.click(
      screen.getByRole("button", { name: "Continue with Google" })
    );

    await waitFor(() => {
      expect(screen.queryByRole("alert")).toBeNull();
    });
  });

  it("keeps the return path but not the error when switching mode", async () => {
    renderWithRouter(
      <LoginPanel
        error="access_denied"
        mode="signup"
        redirect="/invite/tok_abc"
      />
    );
    await screen.findByRole("alert");

    const link = screen.getByRole("link", { name: "Sign in instead" });

    expect(link.getAttribute("href")).toBe(
      "/login?mode=signin&redirect=%2Finvite%2Ftok_abc"
    );
  });
});
