import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";
import { DeleteAccount } from "@/routes/_auth/account/-components/delete-account";

import {
  calls,
  deletionAnswer,
  refusal,
  resetCalls,
  signInAgain,
} from "../../../../account-orpc-mock";
import { answersWith, refusesWith } from "../../../../auth-answers";
import {
  cacheAccountData,
  watchAccountDataAtNavigation,
} from "../../../../cached-account";
import { neverSettles } from "../../../../cached-list";
import { renderWithRouter } from "../../../../render-with-router";
import {
  isDisabled,
  queryClientWithoutRetries,
} from "../../../../settings-fixtures";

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
const DELETE = "Delete account";
const FAILED = "We couldn't check your events.";
const CANNOT_UNDO =
  "Deletes your account, sign-ins and settings straight away. This can't be undone.";
const LEAVES =
  "You'll be taken off these events, and your upcoming meetings passed to other hosts where possible:";
const ONLY_ORGANISER =
  "You're the only organiser of these events. Make someone else an organiser, or delete them, first.";
const DELETING_TELLS =
  "Deleting an event tells everyone with a meeting still to come that it is cancelled.";
const SIGN_IN_AGAIN = "Sign in again to do this.";

const DRAMA = { id: "evt_drama", name: "Drama" };
const ROBOTICS = { id: "evt_robotics", name: "Robotics Society" };

const signOut = vi.mocked(authClient.signOut);

const renderSection = (queryClient = queryClientWithoutRetries()) =>
  renderWithRouter(<DeleteAccount email={EMAIL} />, "/account", queryClient);

const openDialog = async () => {
  fireEvent.click(await screen.findByRole("button", { name: DELETE }));

  return await screen.findByRole("alertdialog", {
    name: "Delete your account?",
  });
};

const type = (dialog: HTMLElement, value: string) => {
  fireEvent.change(
    within(dialog).getByRole("textbox", { name: `Type ${EMAIL} to confirm` }),
    { target: { value } }
  );
};

const deleteButton = (dialog: HTMLElement) =>
  within(dialog).getByRole("button", { name: DELETE });

const confirmDeletion = async (typed = EMAIL) => {
  const dialog = await openDialog();
  type(dialog, typed);
  await waitFor(() => {
    expect(isDisabled(deleteButton(dialog))).toBe(false);
  });
  fireEvent.click(deleteButton(dialog));
};

beforeEach(() => {
  toastError.mockReset();
  toastSuccess.mockReset();
  signOut.mockReset().mockImplementation(answersWith({ success: true }));
  resetCalls();
});

describe("DeleteAccount", () => {
  it("shows a skeleton while loading", async () => {
    calls.deletion.mockImplementation(neverSettles);
    const { container } = renderSection();

    await waitFor(() => {
      expect(container.querySelector("[data-slot=skeleton]")).not.toBeNull();
    });
    expect(screen.queryByRole("button", { name: DELETE })).toBeNull();
  });

  it("offers another try when loading fails, without a toast as well", async () => {
    calls.deletion.mockRejectedValueOnce(new TypeError("Failed to fetch"));
    renderSection();

    await screen.findByText(FAILED);
    expect(screen.queryByRole("button", { name: DELETE })).toBeNull();
    expect(toastError).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    await screen.findByRole("button", { name: DELETE });
    expect(screen.queryByText(FAILED)).toBeNull();
  });

  it("says what is deleted, naming no events when there are none", async () => {
    renderSection();

    await screen.findByText(CANNOT_UNDO);

    screen.getByRole("button", { name: DELETE });
    expect(screen.queryByText(LEAVES)).toBeNull();
    expect(screen.queryByText(ONLY_ORGANISER)).toBeNull();
  });

  it("names the events the person will be taken off", async () => {
    calls.deletion.mockResolvedValue(
      deletionAnswer({ leaves: [DRAMA, ROBOTICS] })
    );
    renderSection();

    await screen.findByText(LEAVES);

    screen.getByText(CANNOT_UNDO);
    screen.getByText(DRAMA.name);
    screen.getByText(ROBOTICS.name);
    screen.getByRole("button", { name: DELETE });
  });

  it("links to the events only they organise instead of offering to delete", async () => {
    calls.deletion.mockResolvedValue(
      deletionAnswer({ leaves: [DRAMA], soleOrganiserOf: [ROBOTICS] })
    );
    renderSection();

    await screen.findByText(ONLY_ORGANISER);

    expect(
      screen.getByRole("link", { name: ROBOTICS.name }).getAttribute("href")
    ).toBe(`/events/${ROBOTICS.id}`);
    screen.getByText(DELETING_TELLS);
    expect(screen.queryByText(CANNOT_UNDO)).toBeNull();
    expect(screen.queryByRole("button", { name: DELETE })).toBeNull();
  });
});

describe("confirming", () => {
  it("does nothing on Cancel", async () => {
    renderSection();

    const dialog = await openDialog();
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));

    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).toBeNull();
    });
    expect(calls.delete).not.toHaveBeenCalled();
  });

  it("needs the whole address typed first", async () => {
    renderSection();
    const dialog = await openDialog();
    expect(isDisabled(deleteButton(dialog))).toBe(true);

    for (const typed of ["ada", "ada@example.co", "bob@example.com", "  "]) {
      type(dialog, typed);
      expect(isDisabled(deleteButton(dialog))).toBe(true);
    }
    fireEvent.click(deleteButton(dialog));

    expect(calls.delete).not.toHaveBeenCalled();
  });

  it.each([EMAIL, "  ADA@Example.com "])(
    "deletes the account with '%s' typed, signs out, forgets everything and goes home",
    async (typed) => {
      const queryClient = queryClientWithoutRetries();
      cacheAccountData(queryClient);
      const { router } = renderSection(queryClient);
      const accountDataAtNavigation = watchAccountDataAtNavigation(
        router,
        queryClient
      );

      await confirmDeletion(typed);

      await waitFor(() => {
        expect(router.state.location.pathname).toBe("/");
      });
      expect(calls.delete).toHaveBeenCalledOnce();
      expect(calls.delete.mock.calls[0]?.[0].email.trim().toLowerCase()).toBe(
        EMAIL
      );
      expect(signOut).toHaveBeenCalledOnce();
      expect(signOut.mock.invocationCallOrder[0]).toBeGreaterThan(
        calls.delete.mock.invocationCallOrder[0] ?? Number.POSITIVE_INFINITY
      );
      expect(accountDataAtNavigation()).toEqual([]);
      await waitFor(() => {
        expect(toastSuccess.mock.calls.map(([text]) => text)).toEqual([
          "Your account was deleted",
        ]);
      });
    }
  );

  it.each([
    { how: "is refused", answer: refusesWith({ message: "No session" }) },
    {
      how: "never gets through",
      answer: (() => Promise.reject(new TypeError("Failed to fetch"))) as never,
    },
  ])("goes on when signing out afterwards $how", async ({ answer }) => {
    signOut.mockImplementation(answer);
    const queryClient = queryClientWithoutRetries();
    cacheAccountData(queryClient);
    const { router } = renderSection(queryClient);
    const accountDataAtNavigation = watchAccountDataAtNavigation(
      router,
      queryClient
    );

    await confirmDeletion();

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/");
    });
    expect(accountDataAtNavigation()).toEqual([]);
    await waitFor(() => {
      expect(toastSuccess.mock.calls.map(([text]) => text)).toEqual([
        "Your account was deleted",
      ]);
    });
    expect(toastError).not.toHaveBeenCalled();
  });

  it("shows the server's reason on failure, keeps the dialog open and stays signed in", async () => {
    calls.delete.mockRejectedValue(
      refusal("BAD_REQUEST", "That isn't your email address")
    );
    const { router } = renderSection();

    await confirmDeletion();

    await waitFor(() => {
      expect(toastError.mock.calls.map(([text]) => text)).toEqual([
        "That isn't your email address",
      ]);
    });
    screen.getByRole("alertdialog", { name: "Delete your account?" });
    expect(signOut).not.toHaveBeenCalled();
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(router.state.location.pathname).toBe("/account");
  });

  it("closes and shows the events to hand over when the server finds some", async () => {
    calls.delete.mockImplementation(() => {
      calls.deletion.mockResolvedValue(
        deletionAnswer({ soleOrganiserOf: [ROBOTICS] })
      );

      return Promise.reject(
        refusal(
          "CONFLICT",
          "Hand over or delete the events only you organise first"
        )
      );
    });
    renderSection();

    await confirmDeletion();

    await screen.findByRole("link", { name: ROBOTICS.name });
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(screen.queryByRole("button", { name: DELETE })).toBeNull();
    expect(toastError.mock.calls.map(([text]) => text)).toEqual([
      "Hand over or delete the events only you organise first",
    ]);
    expect(signOut).not.toHaveBeenCalled();
  });
});

describe("a sign-in too old to delete with", () => {
  const old = deletionAnswer({ recentSignIn: false });

  it("offers signing in again in place of deleting", async () => {
    calls.deletion.mockResolvedValue(old);
    renderSection();

    await screen.findByText(SIGN_IN_AGAIN);

    screen.getByRole("button", { name: "Sign in again" });
    expect(screen.queryByRole("button", { name: DELETE })).toBeNull();
  });

  it("offers it too when deleting is refused for that", async () => {
    calls.delete.mockImplementation(() => {
      calls.deletion.mockResolvedValue(old);

      return Promise.reject(signInAgain());
    });
    renderSection();

    await confirmDeletion();

    await screen.findByText(SIGN_IN_AGAIN);
    await screen.findByRole("button", { name: "Sign in again" });
    expect(screen.queryByRole("button", { name: DELETE })).toBeNull();
    expect(signOut).not.toHaveBeenCalled();
  });

  it("signs out, then comes back here after signing in", async () => {
    calls.deletion.mockResolvedValue(old);
    const { router } = renderSection();

    fireEvent.click(
      await screen.findByRole("button", { name: "Sign in again" })
    );

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/login");
    });
    expect(router.state.location.search).toEqual({ redirect: "/account" });
    expect(signOut).toHaveBeenCalledOnce();
    expect(calls.delete).not.toHaveBeenCalled();
  });

  it("stays and says why when signing out fails", async () => {
    calls.deletion.mockResolvedValue(old);
    signOut.mockImplementation(refusesWith({ message: "Try again later" }));
    const { router } = renderSection();

    fireEvent.click(
      await screen.findByRole("button", { name: "Sign in again" })
    );

    await waitFor(() => {
      expect(toastError.mock.calls.map(([text]) => text)).toEqual([
        "Try again later",
      ]);
    });
    expect(router.state.location.pathname).toBe("/account");
  });
});
