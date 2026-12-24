import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";
import { currentSession } from "@/lib/session";
import { LoginPanel } from "@/routes/login/-components/login-panel";
import { createQueryClient } from "@/utils/query-client";

import { answersWith, refusesWith } from "../../../auth-answers";
import {
  cacheAccountData,
  holdsAllAccountData,
  watchAccountDataAtNavigation,
} from "../../../cached-account";
import { neverSettles } from "../../../cached-list";
import { renderWithRouter } from "../../../render-with-router";
import {
  signedInAs,
  watchSessionAtNavigation,
} from "../../../session-at-navigation";

vi.mock("@/lib/auth-client", () => ({
  authClient: {
    emailOtp: { sendVerificationOtp: vi.fn() },
    getSession: vi.fn(),
    signIn: { email: vi.fn(), emailOtp: vi.fn(), social: vi.fn() },
  },
}));

const EMAIL = "grace@example.com";
const UNREACHABLE =
  "We couldn't reach notcal. Check your connection and try again.";
const LEGAL =
  "By continuing you agree to the Terms of service and Privacy policy.";
const BAD_EMAIL = "Enter an email address like name@example.com";
const BAD_CODE = "Enter the 6-digit code";
const NO_CODE_CAME = /explains how to sign in/iu;

const sendCode = vi.mocked(authClient.emailOtp.sendVerificationOtp);
const signInWithCode = vi.mocked(authClient.signIn.emailOtp);
const signInWithPassword = vi.mocked(authClient.signIn.email);
const signInWithProvider = vi.mocked(authClient.signIn.social);

const signedIn = (name: string) =>
  answersWith({ token: "token", user: { email: EMAIL, name } });

const press = (name: string) => {
  fireEvent.click(screen.getByRole("button", { name }));
};

const type = (label: string, value: string) => {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
};

const typedIn = (label: string): string =>
  screen.getByRole<HTMLInputElement>("textbox", { name: label }).value;

const emailStep = () =>
  screen.findByRole("heading", {
    level: 1,
    name: "Sign in or create an account",
  });

const codeStep = () =>
  screen.findByRole("heading", { level: 1, name: "Check your email" });

const passwordStep = () =>
  screen.findByRole("heading", { level: 1, name: "Sign in with a password" });

const askForCode = async (email = EMAIL) => {
  await emailStep();
  type("Email", email);
  press("Email me a code");
};

const reachCodeStep = async () => {
  await askForCode();
  await codeStep();
};

const enterCode = (code = "123456") => {
  type("Code", code);
  press("Sign in");
};

const reachPasswordStep = async () => {
  await emailStep();
  press("Use a password");
  await passwordStep();
};

const enterPassword = (email = EMAIL) => {
  type("Email", email);
  type("Password", "correct-horse");
  press("Sign in");
};

// The label of the field the keyboard is in, or the tag of whatever else has focus.
const focused = (): string | undefined => {
  const element = document.activeElement;

  return element instanceof HTMLInputElement
    ? element.labels?.[0]?.textContent
    : element?.tagName;
};

const expectFocusIn = async (label: string) => {
  await waitFor(() => {
    expect(focused()).toBe(label);
  });
};

const alertText = async () => (await screen.findByRole("alert")).textContent;

beforeEach(() => {
  sendCode.mockReset().mockImplementation(answersWith({ success: true }));
  signInWithCode.mockReset().mockImplementation(signedIn("Grace"));
  signInWithPassword.mockReset().mockImplementation(signedIn("Grace"));
  signInWithProvider.mockReset().mockImplementation(neverSettles as never);
  vi.mocked(authClient.getSession)
    .mockReset()
    .mockResolvedValue(signedInAs(EMAIL, "Grace"));
});

describe("the email step", () => {
  it("offers a code, then Google and Microsoft, then a password", async () => {
    renderWithRouter(<LoginPanel />);

    await emailStep();
    const inOrder = [
      screen.getByRole("textbox", { name: "Email" }),
      screen.getByRole("button", { name: "Email me a code" }),
      screen.getByText("or"),
      screen.getByRole("button", { name: "Continue with Google" }),
      screen.getByRole("button", { name: "Continue with Microsoft" }),
      screen.getByRole("button", { name: "Use a password" }),
    ];

    const found = [...document.querySelectorAll<HTMLElement>("*")].filter(
      (element) => inOrder.includes(element)
    );
    expect(found).toEqual(inOrder);
    expect(screen.queryByLabelText("Password")).toBeNull();
    expect(screen.queryByLabelText("Name")).toBeNull();
  });

  it("points everyone to the terms and privacy policy", async () => {
    const { container } = renderWithRouter(<LoginPanel />);

    await emailStep();
    const terms = screen.getByRole("link", { name: "Terms of service" });
    const privacy = screen.getByRole("link", { name: "Privacy policy" });

    expect(terms.getAttribute("href")).toBe("/terms");
    expect(privacy.getAttribute("href")).toBe("/privacy");
    expect(container.textContent).toContain(LEGAL);
  });

  it("sends a sign-in code to the address, then asks for it", async () => {
    renderWithRouter(<LoginPanel />);

    await reachCodeStep();

    expect(sendCode).toHaveBeenCalledOnce();
    expect(sendCode.mock.calls[0]?.[0]).toMatchObject({
      email: EMAIL,
      type: "sign-in",
    });
  });

  it("says it is sending meanwhile", async () => {
    sendCode.mockImplementation(neverSettles as never);
    renderWithRouter(<LoginPanel />);

    await askForCode();

    const button = await screen.findByRole<HTMLButtonElement>("button", {
      name: "Sending code…",
    });
    expect(button.disabled).toBe(true);
  });

  it.each(["", "grace", "grace@"])(
    "sends nothing to the bad address '%s'",
    async (email) => {
      renderWithRouter(<LoginPanel />);

      await askForCode(email);

      await screen.findByText(BAD_EMAIL);
      expect(sendCode).not.toHaveBeenCalled();
    }
  );

  it.each([
    {
      name: "the server's reason",
      answer: refusesWith({ message: "Too many attempts; try again later" }),
      message: "Too many attempts; try again later",
    },
    {
      name: "a plain message when the server gives no reason",
      answer: refusesWith({ statusText: "Bad Gateway" }),
      message: UNREACHABLE,
    },
    {
      name: "a plain message, not the browser's, when the request fails",
      answer: (() => Promise.reject(new TypeError("Failed to fetch"))) as never,
      message: UNREACHABLE,
    },
  ])("stays put and shows $name", async ({ answer, message }) => {
    sendCode.mockImplementation(answer);
    renderWithRouter(<LoginPanel />);

    await askForCode();

    expect(await alertText()).toBe(message);
    await emailStep();
    expect(typedIn("Email")).toBe(EMAIL);
    await screen.findByRole("button", { name: "Email me a code" });
  });
});

describe("the code step", () => {
  it("says where the code went, how long it lasts and what to do without one", async () => {
    const { container } = renderWithRouter(<LoginPanel />);

    await reachCodeStep();

    expect(container.textContent).toContain(EMAIL);
    expect(container.textContent).toContain("10 minutes");
    expect(container.textContent).toMatch(NO_CODE_CAME);
  });

  it("lets phones fill the code in and shows a number pad", async () => {
    renderWithRouter(<LoginPanel />);

    await reachCodeStep();
    const code = screen.getByRole("textbox", { name: "Code" });

    expect(code.getAttribute("autocomplete")).toBe("one-time-code");
    expect(code.getAttribute("inputmode")).toBe("numeric");
  });

  it.each(["123456", " 123456 ", "123 456", " 12 34 56 "])(
    "signs in with the code typed as '%s'",
    async (typed) => {
      const { router } = renderWithRouter(<LoginPanel />, "/login");
      await reachCodeStep();

      enterCode(typed);

      await waitFor(() => {
        expect(router.state.location.pathname).toBe("/events");
      });
      expect(signInWithCode).toHaveBeenCalledOnce();
      expect(signInWithCode.mock.calls[0]?.[0]).toMatchObject({
        email: EMAIL,
        otp: "123456",
      });
    }
  );

  it.each(["", "12345", "1234567", "12a456", "abcdef"])(
    "sends nothing for '%s'",
    async (typed) => {
      renderWithRouter(<LoginPanel />);
      await reachCodeStep();

      enterCode(typed);

      await screen.findByText(BAD_CODE);
      expect(signInWithCode).not.toHaveBeenCalled();
    }
  );

  it("says it is signing in meanwhile", async () => {
    signInWithCode.mockImplementation(neverSettles as never);
    renderWithRouter(<LoginPanel />);
    await reachCodeStep();

    enterCode();

    const button = await screen.findByRole<HTMLButtonElement>("button", {
      name: "Signing in…",
    });
    expect(button.disabled).toBe(true);
  });

  it.each([
    {
      name: "a wrong code",
      answer: refusesWith({ code: "INVALID_OTP", message: "Invalid OTP" }),
      message: "That code isn't right. Check it and try again.",
    },
    {
      name: "an expired code",
      answer: refusesWith({ code: "OTP_EXPIRED", message: "OTP expired" }),
      message: "That code has expired. Send a new one.",
    },
    {
      name: "too many wrong codes",
      answer: refusesWith({
        code: "TOO_MANY_ATTEMPTS",
        message: "Too many attempts",
      }),
      message: "Too many wrong codes. Send a new one.",
    },
    {
      name: "any other refusal with the server's reason",
      answer: refusesWith({ message: "Too many attempts; try again later" }),
      message: "Too many attempts; try again later",
    },
    {
      name: "a refusal without a reason",
      answer: refusesWith({ statusText: "Bad Gateway" }),
      message: UNREACHABLE,
    },
    {
      name: "a request that never got through",
      answer: (() => Promise.reject(new TypeError("Failed to fetch"))) as never,
      message: UNREACHABLE,
    },
  ])("explains $name and stays put", async ({ answer, message }) => {
    signInWithCode.mockImplementation(answer);
    const { router } = renderWithRouter(<LoginPanel />, "/login");
    await reachCodeStep();

    enterCode();

    expect(await alertText()).toBe(message);
    await codeStep();
    await screen.findByRole("button", { name: "Sign in" });
    expect(router.state.location.pathname).toBe("/login");
  });

  it("sends a new code and says so", async () => {
    renderWithRouter(<LoginPanel />);
    await reachCodeStep();
    sendCode.mockClear();

    press("Send a new code");

    const status = await screen.findByRole("status");
    await waitFor(() => {
      expect(status.textContent).toBe("We sent a new code.");
    });
    expect(sendCode).toHaveBeenCalledOnce();
    expect(sendCode.mock.calls[0]?.[0]).toMatchObject({
      email: EMAIL,
      type: "sign-in",
    });
  });

  it.each([
    {
      name: "the server's reason",
      answer: refusesWith({ message: "Too many attempts; try again later" }),
      message: "Too many attempts; try again later",
    },
    {
      name: "a plain message when there is no reason",
      answer: refusesWith({ statusText: "Bad Gateway" }),
      message: UNREACHABLE,
    },
  ])(
    "shows $name when a new code cannot be sent",
    async ({ answer, message }) => {
      renderWithRouter(<LoginPanel />);
      await reachCodeStep();
      sendCode.mockImplementation(answer);

      press("Send a new code");

      expect(await alertText()).toBe(message);
      await codeStep();
      expect(screen.queryByText("We sent a new code.")).toBeNull();
    }
  );

  it("goes back for a different email with the address still filled in", async () => {
    renderWithRouter(<LoginPanel />);
    await reachCodeStep();

    press("Use a different email");

    await emailStep();
    expect(typedIn("Email")).toBe(EMAIL);

    type("Email", "ada@example.com");
    press("Email me a code");
    await codeStep();
    enterCode();

    await waitFor(() => {
      expect(signInWithCode).toHaveBeenCalledOnce();
    });
    expect(signInWithCode.mock.calls[0]?.[0]).toMatchObject({
      email: "ada@example.com",
    });
  });
});

describe("the password step", () => {
  it("carries the address there and back", async () => {
    renderWithRouter(<LoginPanel />);
    await emailStep();
    type("Email", EMAIL);

    press("Use a password");

    await passwordStep();
    expect(typedIn("Email")).toBe(EMAIL);

    type("Email", "ada@example.com");
    press("Email me a code instead");

    await emailStep();
    expect(typedIn("Email")).toBe("ada@example.com");
    expect(sendCode).not.toHaveBeenCalled();
  });

  it("offers no sign-up", async () => {
    renderWithRouter(<LoginPanel />);

    await reachPasswordStep();

    screen.getByLabelText("Password");
    screen.getByRole("button", { name: "Sign in" });
    expect(screen.queryByLabelText("Name")).toBeNull();
    expect(screen.queryByRole("button", { name: "Create account" })).toBeNull();
    expect(
      screen.queryByRole("link", { name: "Create an account" })
    ).toBeNull();
  });

  it("sends the address and password", async () => {
    renderWithRouter(<LoginPanel />);
    await reachPasswordStep();

    enterPassword();

    await waitFor(() => {
      expect(signInWithPassword).toHaveBeenCalledOnce();
    });
    expect(signInWithPassword.mock.calls[0]?.[0]).toMatchObject({
      email: EMAIL,
      password: "correct-horse",
    });
  });

  it("asks for a real address and a password before sending anything", async () => {
    renderWithRouter(<LoginPanel />);
    await reachPasswordStep();
    type("Email", "grace");

    press("Sign in");

    await screen.findByText(BAD_EMAIL);
    screen.getByText("Enter your password");
    expect(signInWithPassword).not.toHaveBeenCalled();
  });

  it.each([
    {
      name: "the server's reason",
      error: {
        message: "Invalid email or password",
        statusText: "Unauthorized",
      },
      message: "Invalid email or password",
    },
    {
      name: "a plain message, never a raw HTTP status, without one",
      error: { statusText: "Not Found" },
      message: UNREACHABLE,
    },
  ])("shows $name when refused", async ({ error, message }) => {
    signInWithPassword.mockImplementation(refusesWith(error));
    renderWithRouter(<LoginPanel />);
    await reachPasswordStep();

    enterPassword();

    expect(await alertText()).toBe(message);
    await passwordStep();
  });
});

const WAYS_IN = [
  {
    way: "a code",
    call: signInWithCode,
    reach: reachCodeStep,
    submit: () => enterCode(),
  },
  {
    way: "a password",
    call: signInWithPassword,
    reach: reachPasswordStep,
    submit: () => enterPassword(),
  },
];

describe.each(WAYS_IN)("after signing in with $way", (wayIn) => {
  const { call, reach, submit } = wayIn;

  it.each([
    { name: "Grace", redirect: undefined, lands: "/events", search: {} },
    {
      name: "Grace",
      redirect: "/invite/tok_abc",
      lands: "/invite/tok_abc",
      search: {},
    },
    { name: "", redirect: undefined, lands: "/welcome", search: {} },
    {
      name: "",
      redirect: "/invite/tok_abc",
      lands: "/welcome",
      search: { redirect: "/invite/tok_abc" },
    },
  ])(
    "forgets the previous person and goes to $lands when the name is '$name' and the return path $redirect",
    async ({ name, redirect, lands, search }) => {
      vi.mocked(authClient.getSession)
        .mockReset()
        .mockResolvedValueOnce(signedInAs("ada@example.com", "Ada"))
        .mockResolvedValue(signedInAs(EMAIL, name));
      call.mockImplementation(signedIn(name));
      const queryClient = createQueryClient();
      await currentSession(queryClient);
      cacheAccountData(queryClient);
      const { router } = renderWithRouter(
        <LoginPanel redirect={redirect} />,
        "/login",
        queryClient
      );
      await reach();
      const accountData = watchAccountDataAtNavigation(router, queryClient);
      const session = watchSessionAtNavigation(router, queryClient);

      submit();

      await waitFor(() => {
        expect(router.state.location.pathname).toBe(lands);
      });
      expect(router.state.location.search).toEqual(search);
      expect(accountData()).toEqual([]);
      expect(await session()).toBe(EMAIL);
    }
  );

  it("stays put and keeps the cache when it fails", async () => {
    const ada = signedInAs("ada@example.com", "Ada");
    vi.mocked(authClient.getSession)
      .mockReset()
      .mockResolvedValueOnce(ada)
      .mockResolvedValue(signedInAs(EMAIL, "Grace"));
    call.mockImplementation(refusesWith({ message: "Not allowed" }));
    const queryClient = createQueryClient();
    await currentSession(queryClient);
    cacheAccountData(queryClient);
    const { router } = renderWithRouter(<LoginPanel />, "/login", queryClient);
    await reach();

    submit();

    expect(await alertText()).toBe("Not allowed");
    expect(holdsAllAccountData(queryClient)).toBe(true);
    expect(await currentSession(queryClient)).toEqual(ada);
    expect(router.state.location.pathname).toBe("/login");
  });
});

const PROVIDERS = [
  { provider: "google", label: "Google", other: "Microsoft" },
  { provider: "microsoft", label: "Microsoft", other: "Google" },
] as const;

const isDisabled = (name: string): boolean =>
  screen.getByRole<HTMLButtonElement>("button", { name }).disabled;

describe.each(PROVIDERS)(
  "signing in with $label",
  ({ provider, label, other }) => {
    it.each([
      {
        name: "to events by default",
        redirect: undefined,
        lands: "/events",
        search: {},
      },
      {
        name: "to the return path",
        redirect: "/invite/tok_abc?from=email&step=2",
        lands: "/invite/tok_abc?from=email&step=2",
        search: { redirect: "/invite/tok_abc?from=email&step=2" },
      },
    ])("opens and comes back $name", async ({ redirect, lands, search }) => {
      renderWithRouter(<LoginPanel redirect={redirect} />);
      await emailStep();

      press(`Continue with ${label}`);

      await waitFor(() => {
        expect(signInWithProvider).toHaveBeenCalledTimes(1);
      });
      const [body] = signInWithProvider.mock.calls[0] ?? [];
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
    });

    it("says it is opening and disables both buttons, even once the browser is leaving", async () => {
      const opened = Promise.resolve({
        data: { redirect: true, url: "https://provider.test/authorize" },
        error: null,
      });
      signInWithProvider.mockReturnValue(opened as never);
      renderWithRouter(<LoginPanel />);
      await emailStep();

      press(`Continue with ${label}`);

      await screen.findByRole("button", { name: `Opening ${label}…` });
      // Lets the panel react to the answer before looking.
      await act(async () => {
        await opened;
      });
      expect(isDisabled(`Opening ${label}…`)).toBe(true);
      expect(isDisabled(`Continue with ${other}`)).toBe(true);
    });

    // Back from the provider can restore the page exactly as it was left.
    it("can be tried again when the browser comes back to the page", async () => {
      renderWithRouter(<LoginPanel />);
      await emailStep();
      press(`Continue with ${label}`);
      await screen.findByRole("button", { name: `Opening ${label}…` });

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
      signInWithProvider.mockImplementation(settle as never);
      renderWithRouter(<LoginPanel />);
      await emailStep();

      press(`Continue with ${label}`);

      expect(await alertText()).toBe(message);
      await screen.findByRole("button", { name: `Continue with ${label}` });
      expect(isDisabled(`Continue with ${label}`)).toBe(false);
      expect(isDisabled(`Continue with ${other}`)).toBe(false);
    });

    it("clears the alert it arrived with on a new attempt", async () => {
      renderWithRouter(<LoginPanel error="access_denied" />);
      await emailStep();
      await screen.findByRole("alert");

      press(`Continue with ${label}`);

      await waitFor(() => {
        expect(screen.queryByRole("alert")).toBeNull();
      });
    });
  }
);

describe("arriving with an error", () => {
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
      message: "We couldn't sign you in. Try again, or use an emailed code.",
    },
    // A name every object inherits, so a plain lookup would find something.
    {
      error: "constructor",
      message: "We couldn't sign you in. Try again, or use an emailed code.",
    },
  ])("explains $error on the email step", async ({ error, message }) => {
    renderWithRouter(<LoginPanel error={error} />);

    await emailStep();

    expect(await alertText()).toBe(message);
  });

  it("clears the alert when a code is asked for", async () => {
    sendCode.mockImplementation(neverSettles as never);
    renderWithRouter(<LoginPanel error="access_denied" />);
    await emailStep();
    await screen.findByRole("alert");

    await askForCode();

    await waitFor(() => {
      expect(screen.queryByRole("alert")).toBeNull();
    });
    expect(sendCode).toHaveBeenCalledOnce();
  });
});

describe("where the keyboard is", () => {
  it.each([undefined, "access_denied"])(
    "moves only once the visitor changes step, having arrived with the error %s",
    async (error) => {
      renderWithRouter(<LoginPanel error={error} />);

      await emailStep();
      expect(focused()).toBe("BODY");

      press("Use a password");

      await passwordStep();
      await expectFocusIn("Email");
    }
  );

  it("goes to the code once one is sent", async () => {
    renderWithRouter(<LoginPanel />);

    await reachCodeStep();

    await expectFocusIn("Code");
  });

  it("goes to the password when the address is already filled in", async () => {
    renderWithRouter(<LoginPanel />);
    await emailStep();
    type("Email", EMAIL);

    press("Use a password");

    await passwordStep();
    await expectFocusIn("Password");
  });

  it.each([
    { from: "the code", reach: reachCodeStep, back: "Use a different email" },
    {
      from: "the password",
      reach: reachPasswordStep,
      back: "Email me a code instead",
    },
  ])("goes to the address on the way back from $from", async (step) => {
    renderWithRouter(<LoginPanel />);
    await step.reach();

    press(step.back);

    await emailStep();
    await expectFocusIn("Email");
  });
});
