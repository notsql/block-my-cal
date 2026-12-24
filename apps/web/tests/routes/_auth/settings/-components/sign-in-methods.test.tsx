import type { QueryClient } from "@tanstack/react-query";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";
import { forgetAccount } from "@/lib/session";
import { SignInMethods } from "@/routes/_auth/settings/-components/sign-in-methods";
import { orpc } from "@/utils/orpc";

import {
  calls,
  loginFixture,
  loginsAnswer,
  refusal,
  resetCalls,
  signInAgain,
} from "../../../../account-orpc-mock";
import { answersWith, refusesWith } from "../../../../auth-answers";
import { neverSettles } from "../../../../cached-list";
import { renderWithRouter } from "../../../../render-with-router";
import { queryClientWithoutRetries } from "../../../../settings-fixtures";

const { toastError, toastSuccess } = vi.hoisted(() => ({
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: toastSuccess, error: toastError },
}));

vi.mock("@/lib/auth-client", () => ({ authClient: { signOut: vi.fn() } }));

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../../../account-orpc-mock")).orpcMock
);

const EMAIL = "ada@example.com";
const FAILED = "We couldn't load your sign-in methods.";
const UNLINK = "Unlink Google ada@example.com";
const ANY_UNLINK = /^Unlink/u;
const VERIFY_FIRST = "Verify your email before unlinking this";
const SIGN_IN_AGAIN = "Sign in again to do this.";
const NO_LONGER = "You won't be able to sign in with it any more.";
const LOSES = "These events will lose a connection:";
const STAYS = "Meetings already in calendars stay there.";

const signOut = vi.mocked(authClient.signOut);

const renderMethods = (
  verified = true,
  queryClient = queryClientWithoutRetries()
) =>
  renderWithRouter(
    <SignInMethods email={EMAIL} verified={verified} />,
    "/settings",
    queryClient
  );

// Each method is an item in a list.
const rowOf = (element: HTMLElement) => {
  const item = element.closest("li, [role=listitem]");

  if (item === null) {
    throw new Error("Not in a list");
  }

  return within(item as HTMLElement);
};

const row = async (name: string) => rowOf(await screen.findByText(name));

const openDialog = async (name = UNLINK, title = "Unlink Google?") => {
  fireEvent.click(await screen.findByRole("button", { name }));

  return await screen.findByRole("alertdialog", { name: title });
};

const confirm = (dialog: HTMLElement) => {
  fireEvent.click(within(dialog).getByRole("button", { name: "Unlink" }));
};

// Data the next reader would fetch again.
const isStale = (queryClient: QueryClient, queryKey: readonly unknown[]) =>
  queryClient.getQueryState(queryKey)?.isInvalidated ?? true;

beforeEach(() => {
  toastError.mockReset();
  toastSuccess.mockReset();
  signOut.mockReset().mockImplementation(answersWith({ success: true }));
  resetCalls();
});

describe("SignInMethods", () => {
  it("shows emailed codes as on, with the address, once it is verified", async () => {
    calls.logins.mockResolvedValue(loginsAnswer([]));
    renderMethods();

    const code = await row("Emailed code");

    code.getByText(EMAIL);
    code.getByText("On");
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("sends somebody with an unverified address to verify it", async () => {
    renderMethods(false);

    const code = await row("Emailed code");

    code.getByText("Verify your email first");
    expect(code.queryByText("On")).toBeNull();
    expect(
      code.getByRole("link", { name: "Verify email" }).getAttribute("href")
    ).toBe("/account");
  });

  it("shows both providers as not linked when neither is", async () => {
    calls.logins.mockResolvedValue(loginsAnswer([]));
    renderMethods();

    (await row("Google")).getByText("Not linked");
    (await row("Microsoft")).getByText("Not linked");

    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(screen.queryAllByRole("button")).toEqual([]);
  });

  it("gives each login a row, with its address and a button named after it", async () => {
    calls.logins.mockResolvedValue(
      loginsAnswer([
        loginFixture(),
        loginFixture({ id: "acc_work", email: "ada@work.example" }),
      ])
    );
    renderMethods();

    const first = rowOf(await screen.findByRole("button", { name: UNLINK }));
    first.getByText("Google");
    first.getByText(EMAIL);
    const second = rowOf(
      screen.getByRole("button", { name: "Unlink Google ada@work.example" })
    );
    second.getByText("Google");
    second.getByText("ada@work.example");
    (await row("Microsoft")).getByText("Not linked");
    // The code, two logins and Microsoft.
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
  });

  it("names a login without an address by its provider alone", async () => {
    calls.logins.mockResolvedValue(
      loginsAnswer([loginFixture({ provider: "microsoft", email: null })])
    );
    renderMethods();

    await screen.findByRole("button", { name: "Unlink Microsoft" });
    (await row("Google")).getByText("Not linked");
  });

  it("asks for a verified email instead of offering to unlink the only way in", async () => {
    calls.logins.mockResolvedValue(
      loginsAnswer([loginFixture({ canUnlink: false })])
    );
    renderMethods(false);

    const google = await row("Google");

    google.getByText(VERIFY_FIRST);
    google.getByText(EMAIL);
    expect(screen.queryByRole("button", { name: ANY_UNLINK })).toBeNull();
  });

  it("shows a skeleton while loading", async () => {
    calls.logins.mockImplementation(neverSettles);
    const { container } = renderMethods();

    await waitFor(() => {
      expect(container.querySelector("[data-slot=skeleton]")).not.toBeNull();
    });
    expect(calls.logins).toHaveBeenCalledOnce();
    expect(screen.queryByText("Not linked")).toBeNull();
  });

  it("offers another try when loading fails, without a toast as well", async () => {
    calls.logins.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    renderMethods();

    await screen.findByText(FAILED);
    expect(screen.queryByText("Not linked")).toBeNull();
    expect(toastError).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    await screen.findByRole("button", { name: UNLINK });
    expect(screen.queryByText(FAILED)).toBeNull();
  });

  it("is forgotten on signing out", async () => {
    const queryClient = queryClientWithoutRetries();
    const { unmount } = renderMethods(true, queryClient);
    await screen.findByRole("button", { name: UNLINK });
    unmount();

    forgetAccount(queryClient);
    calls.logins.mockImplementation(neverSettles);
    const { container } = renderMethods(true, queryClient);

    await waitFor(() => {
      expect(container.querySelector("[data-slot=skeleton]")).not.toBeNull();
    });
    expect(screen.queryByRole("button", { name: UNLINK })).toBeNull();
  });
});

describe("unlinking a login", () => {
  it("asks first, and does nothing on Cancel", async () => {
    renderMethods();

    const dialog = await openDialog();
    expect(dialog.textContent).toContain(NO_LONGER);
    expect(dialog.textContent).not.toContain(LOSES);
    expect(dialog.textContent).not.toContain(STAYS);
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));

    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).toBeNull();
    });
    expect(calls.unlink).not.toHaveBeenCalled();
  });

  it("lists the events that lose a connection, and what each loses", async () => {
    calls.logins.mockResolvedValue(
      loginsAnswer([
        loginFixture({
          events: [
            {
              id: "evt_1",
              name: "Robotics Society",
              connections: ["google-calendar", "google-meet"],
            },
            { id: "evt_2", name: "Zoology", connections: ["google-sheets"] },
          ],
        }),
      ])
    );
    renderMethods();

    const dialog = await openDialog();

    expect(dialog.textContent).toContain(NO_LONGER);
    expect(dialog.textContent).toContain(LOSES);
    expect(dialog.textContent).toContain(STAYS);
    expect(
      within(dialog)
        .getAllByRole("listitem")
        .map(({ textContent }) => textContent)
    ).toEqual([
      "Robotics Society: Google Calendar, Google Meet",
      "Zoology: Google Sheets",
    ]);
  });

  it("unlinks the chosen login, says so and refreshes the list and event connections", async () => {
    calls.logins.mockResolvedValue(
      loginsAnswer([
        loginFixture(),
        loginFixture({
          id: "acc_microsoft",
          provider: "microsoft",
          email: "ada@contoso.com",
        }),
      ])
    );
    calls.unlink.mockImplementation(() => {
      calls.logins.mockResolvedValue(loginsAnswer([loginFixture()]));

      return Promise.resolve();
    });
    const queryClient = queryClientWithoutRetries();
    const input = { eventId: "evt_1" };
    // Google Calendar and Sheets are shown from the event itself, the others from the list.
    const cached = [
      orpc.connection.list.queryKey({ input }),
      orpc.event.get.queryKey({ input }),
    ];
    for (const key of cached) {
      queryClient.setQueryData(key, [] as never);
    }
    renderMethods(true, queryClient);

    confirm(
      await openDialog("Unlink Microsoft ada@contoso.com", "Unlink Microsoft?")
    );

    await waitFor(() => {
      expect(toastSuccess.mock.calls.map(([text]) => text)).toEqual([
        "Microsoft unlinked",
      ]);
    });
    expect(calls.unlink).toHaveBeenCalledOnce();
    expect(calls.unlink.mock.calls[0]?.[0]).toEqual({
      accountId: "acc_microsoft",
    });
    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).toBeNull();
    });
    await waitFor(async () => {
      (await row("Microsoft")).getByText("Not linked");
    });
    await waitFor(() => {
      expect(cached.map((key) => isStale(queryClient, key))).toEqual([
        true,
        true,
      ]);
    });
  });

  it("shows the server's reason on failure and keeps the dialog open", async () => {
    calls.unlink.mockRejectedValue(refusal("NOT_FOUND", "Login not found"));
    renderMethods();

    confirm(await openDialog());

    await waitFor(() => {
      expect(toastError.mock.calls.map(([text]) => text)).toEqual([
        "Login not found",
      ]);
    });
    screen.getByRole("alertdialog", { name: "Unlink Google?" });
    expect(toastSuccess).not.toHaveBeenCalled();
  });
});

describe("a sign-in too old to unlink with", () => {
  const twoLogins = [
    loginFixture(),
    loginFixture({ id: "acc_work", email: "ada@work.example" }),
  ];

  it("shows the logins with one way to sign in again, and no Unlink", async () => {
    calls.logins.mockResolvedValue(loginsAnswer(twoLogins, false));
    renderMethods();

    await screen.findByText(SIGN_IN_AGAIN);

    expect(
      screen.getAllByRole("button", { name: "Sign in again" })
    ).toHaveLength(1);
    screen.getByText("ada@work.example");
    expect(screen.queryByRole("button", { name: ANY_UNLINK })).toBeNull();
  });

  it("shows it too when unlinking is refused for that", async () => {
    calls.unlink.mockImplementation(() => {
      calls.logins.mockResolvedValue(loginsAnswer(twoLogins, false));

      return Promise.reject(signInAgain());
    });
    renderMethods();

    confirm(await openDialog());

    await screen.findByText(SIGN_IN_AGAIN);
    await screen.findByRole("button", { name: "Sign in again" });
    expect(screen.queryByRole("button", { name: ANY_UNLINK })).toBeNull();
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("signs out, then comes back here after signing in", async () => {
    calls.logins.mockResolvedValue(loginsAnswer(twoLogins, false));
    const { router } = renderMethods();

    fireEvent.click(
      await screen.findByRole("button", { name: "Sign in again" })
    );

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/login");
    });
    expect(router.state.location.search).toEqual({ redirect: "/settings" });
    expect(signOut).toHaveBeenCalledOnce();
  });

  it("stays and says why when signing out fails", async () => {
    calls.logins.mockResolvedValue(loginsAnswer(twoLogins, false));
    signOut.mockImplementation(refusesWith({ message: "Try again later" }));
    const { router } = renderMethods();

    fireEvent.click(
      await screen.findByRole("button", { name: "Sign in again" })
    );

    await waitFor(() => {
      expect(toastError.mock.calls.map(([text]) => text)).toEqual([
        "Try again later",
      ]);
    });
    expect(router.state.location.pathname).toBe("/settings");
    screen.getByText(SIGN_IN_AGAIN);
  });
});
