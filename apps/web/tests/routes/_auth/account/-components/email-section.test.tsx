import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";
import { currentSession } from "@/lib/session";
import { EmailSection } from "@/routes/_auth/account/-components/email-section";
import { createQueryClient } from "@/utils/query-client";

import { answersWith, refusesWith } from "../../../../auth-answers";
import { neverSettles } from "../../../../cached-list";
import { renderWithRouter } from "../../../../render-with-router";
import { signedInAs } from "../../../../session-at-navigation";

const { toastSuccess } = vi.hoisted(() => ({ toastSuccess: vi.fn() }));

vi.mock("sonner", () => ({ toast: { success: toastSuccess, error: vi.fn() } }));

vi.mock("@/lib/auth-client", () => ({
  authClient: {
    emailOtp: { sendVerificationOtp: vi.fn(), verifyEmail: vi.fn() },
    getSession: vi.fn(),
  },
}));

const EMAIL = "ada@example.com";
const UNREACHABLE =
  "We couldn't reach notcal. Check your connection and try again.";
const WHY_VERIFY = "Verify it to sign in with an emailed code.";
const NEW_CODE_SENT = "We sent a new code.";

const getSession = vi.mocked(authClient.getSession);
const sendCode = vi.mocked(authClient.emailOtp.sendVerificationOtp);
const verifyEmail = vi.mocked(authClient.emailOtp.verifyEmail);

const press = (name: string) => {
  fireEvent.click(screen.getByRole("button", { name }));
};

const buttonNames = (): (string | null)[] =>
  screen.queryAllByRole("button").map((button) => button.textContent);

const askForCode = async () => {
  fireEvent.click(await screen.findByRole("button", { name: "Verify email" }));
};

const reachCode = async () => {
  await askForCode();
  await screen.findByRole("textbox", { name: "Code" });
};

const enterCode = (code = "123456") => {
  fireEvent.change(screen.getByRole("textbox", { name: "Code" }), {
    target: { value: code },
  });
  press("Verify");
};

const alertText = async () => (await screen.findByRole("alert")).textContent;

const expectNoAlert = async () => {
  await waitFor(() => {
    expect(screen.queryByRole("alert")).toBeNull();
  });
};

const REFUSALS = [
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
  {
    name: "a plain message when the request fails",
    answer: (() => Promise.reject(new TypeError("Failed to fetch"))) as never,
    message: UNREACHABLE,
  },
];

const unverified = <EmailSection email={EMAIL} verified={false} />;

beforeEach(() => {
  toastSuccess.mockReset();
  sendCode.mockReset().mockImplementation(answersWith({ success: true }));
  verifyEmail.mockReset().mockImplementation(answersWith({ status: true }));
  getSession.mockReset().mockResolvedValue(signedInAs(EMAIL, "Ada", false));
});

describe("a verified address", () => {
  it("is shown as verified, with nothing to do", async () => {
    renderWithRouter(<EmailSection email={EMAIL} verified />);

    await screen.findByText(EMAIL);
    screen.getByText("Verified");
    expect(screen.queryByText("Not verified")).toBeNull();
    expect(screen.queryByText(WHY_VERIFY)).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(buttonNames()).toEqual([]);
  });
});

describe("an address that is not verified", () => {
  it("says so, says why to verify it, and offers only that", async () => {
    renderWithRouter(unverified);

    await screen.findByText(EMAIL);
    screen.getByText("Not verified");
    screen.getByText(WHY_VERIFY);
    expect(screen.queryByText("Verified")).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(buttonNames()).toEqual(["Verify email"]);
    expect(sendCode).not.toHaveBeenCalled();
  });

  it("is sent a verification code, then asks for it", async () => {
    const { container } = renderWithRouter(unverified);

    await reachCode();

    expect(sendCode).toHaveBeenCalledOnce();
    expect(sendCode.mock.calls[0]?.[0]).toMatchObject({
      email: EMAIL,
      type: "email-verification",
    });
    expect(container.textContent).toContain(
      `We sent a code to ${EMAIL}. It lasts 10 minutes.`
    );
    screen.getByText("Not verified");
    expect(buttonNames().toSorted()).toEqual(["Send a new code", "Verify"]);
  });

  it("says it is sending meanwhile", async () => {
    sendCode.mockImplementation(neverSettles as never);
    renderWithRouter(unverified);

    await askForCode();

    const button = await screen.findByRole<HTMLButtonElement>("button", {
      name: "Sending code…",
    });
    expect(button.disabled).toBe(true);
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it.each(REFUSALS)(
    "shows $name when the code cannot be sent, until the next try",
    async ({ answer, message }) => {
      sendCode.mockImplementation(answer);
      renderWithRouter(unverified);

      await askForCode();

      expect(await alertText()).toBe(message);
      expect(screen.queryByRole("textbox")).toBeNull();

      sendCode.mockImplementation(neverSettles as never);
      await askForCode();

      await expectNoAlert();
    }
  );
});

describe("the verification code", () => {
  it("can be filled in by phones, shows a number pad and has the keyboard", async () => {
    renderWithRouter(unverified);

    await reachCode();
    const code = screen.getByRole("textbox", { name: "Code" });

    expect(code.getAttribute("autocomplete")).toBe("one-time-code");
    expect(code.getAttribute("inputmode")).toBe("numeric");
    await waitFor(() => {
      expect(document.activeElement).toBe(code);
    });
  });

  // The props stay as they were, as they do until the session is next checked.
  it.each([
    ["123456", "123456"],
    [" 12 34 56 ", "123456"],
    ["12345678", "12345678"],
    [" 1234 56 78 ", "12345678"],
  ])("verifies the address when typed as '%s'", async (typed, otp) => {
    renderWithRouter(unverified);
    await reachCode();

    enterCode(typed);

    await screen.findByText("Verified");
    expect(verifyEmail).toHaveBeenCalledOnce();
    expect(verifyEmail.mock.calls[0]?.[0]).toMatchObject({
      email: EMAIL,
      otp,
    });
    expect(toastSuccess.mock.calls.map(([message]) => message)).toEqual([
      "Email verified",
    ]);
    screen.getByText(EMAIL);
    expect(screen.queryByText("Not verified")).toBeNull();
    expect(screen.queryByText(WHY_VERIFY)).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(buttonNames()).toEqual([]);
  });

  it("makes the next session check say verified", async () => {
    const queryClient = createQueryClient();
    await currentSession(queryClient);
    const verified = signedInAs(EMAIL, "Ada", true);
    getSession.mockResolvedValue(verified);
    renderWithRouter(unverified, "/account", queryClient);
    await reachCode();

    enterCode();

    await waitFor(async () => {
      expect(await currentSession(queryClient)).toEqual(verified);
    });
  });

  it.each(["", "12345", "1234567", "123456789", "12a456", "1234567a"])(
    "is not sent when it is '%s'",
    async (typed) => {
      renderWithRouter(unverified);
      await reachCode();

      enterCode(typed);

      await screen.findByText("Enter the full code from the email");
      expect(verifyEmail).not.toHaveBeenCalled();
    }
  );

  it("says it is verifying meanwhile", async () => {
    verifyEmail.mockImplementation(neverSettles as never);
    renderWithRouter(unverified);
    await reachCode();

    enterCode();

    const button = await screen.findByRole<HTMLButtonElement>("button", {
      name: "Verifying…",
    });
    expect(button.disabled).toBe(true);
    screen.getByText("Not verified");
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
    ...REFUSALS,
  ])(
    "leaves the address unverified and explains: $name",
    async ({ answer, message }) => {
      verifyEmail.mockImplementation(answer);
      renderWithRouter(unverified);
      await reachCode();

      enterCode();

      expect(await alertText()).toBe(message);
      screen.getByText("Not verified");
      await screen.findByRole("button", { name: "Verify" });
      expect(toastSuccess).not.toHaveBeenCalled();
    }
  );

  it.each([
    { attempt: "another code is tried", retry: () => enterCode("654321") },
    {
      attempt: "a new code is asked for",
      retry: () => press("Send a new code"),
    },
  ])("clears the old error when $attempt", async ({ retry }) => {
    verifyEmail.mockImplementation(refusesWith({ message: "Not allowed" }));
    renderWithRouter(unverified);
    await reachCode();
    enterCode();
    await screen.findByRole("alert");
    await screen.findByRole("button", { name: "Verify" });
    verifyEmail.mockImplementation(neverSettles as never);
    sendCode.mockImplementation(neverSettles as never);

    retry();

    await expectNoAlert();
  });
});

describe("sending a new code", () => {
  it("sends one and says so", async () => {
    renderWithRouter(unverified);
    await reachCode();
    expect(screen.queryByText(NEW_CODE_SENT)).toBeNull();
    sendCode.mockClear();

    press("Send a new code");

    await waitFor(() => {
      expect(screen.getByRole("status").textContent).toBe(NEW_CODE_SENT);
    });
    expect(sendCode).toHaveBeenCalledOnce();
    expect(sendCode.mock.calls[0]?.[0]).toMatchObject({
      email: EMAIL,
      type: "email-verification",
    });
  });

  it.each(REFUSALS)(
    "shows $name when it fails",
    async ({ answer, message }) => {
      renderWithRouter(unverified);
      await reachCode();
      sendCode.mockImplementation(answer);

      press("Send a new code");

      expect(await alertText()).toBe(message);
      screen.getByRole("textbox", { name: "Code" });
      expect(screen.queryByText(NEW_CODE_SENT)).toBeNull();
    }
  );
});
