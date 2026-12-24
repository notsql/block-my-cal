import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";
import { forgetAccount } from "@/lib/session";
import { SignInMethods } from "@/routes/_auth/settings/-components/sign-in-methods";

import { answersWith, refusesWith } from "../../../../auth-answers";
import { neverSettles } from "../../../../cached-list";
import { renderWithRouter } from "../../../../render-with-router";
import {
  accountFixture,
  queryClientWithoutRetries,
} from "../../../../settings-fixtures";

const { toastError } = vi.hoisted(() => ({ toastError: vi.fn() }));

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: toastError } }));

vi.mock("@/lib/auth-client", () => ({
  authClient: { listAccounts: vi.fn() },
}));

const EMAIL = "ada@example.com";
const FAILED = "We couldn't load your sign-in methods.";

const listAccounts = vi.mocked(authClient.listAccounts);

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
const row = async (name: string) => {
  const item = (await screen.findByText(name)).closest("li, [role=listitem]");

  if (item === null) {
    throw new Error(`${name} is not in a list`);
  }

  return within(item as HTMLElement);
};

beforeEach(() => {
  toastError.mockReset();
  listAccounts.mockReset().mockImplementation(answersWith([]));
});

describe("SignInMethods", () => {
  it("shows emailed codes as on, with the address, once it is verified", async () => {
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

  it.each([
    { linked: [], google: "Not linked", microsoft: "Not linked" },
    { linked: ["google"], google: "Linked", microsoft: "Not linked" },
    { linked: ["microsoft"], google: "Not linked", microsoft: "Linked" },
    // An old password is no way in any more, so it has no row.
    {
      linked: ["credential", "google", "microsoft"],
      google: "Linked",
      microsoft: "Linked",
    },
  ])(
    "shows Google as $google and Microsoft as $microsoft with $linked, and nothing to change it",
    async ({ google, linked, microsoft }) => {
      listAccounts.mockImplementation(answersWith(linked.map(accountFixture)));
      renderMethods();

      (await row("Google")).getByText(google);
      (await row("Microsoft")).getByText(microsoft);

      expect(screen.getAllByRole("listitem")).toHaveLength(3);
      expect(screen.queryAllByRole("button")).toEqual([]);
    }
  );

  it("shows a skeleton while loading", async () => {
    listAccounts.mockImplementation(neverSettles as never);
    const { container } = renderMethods();

    await waitFor(() => {
      expect(container.querySelector("[data-slot=skeleton]")).not.toBeNull();
    });
    expect(screen.queryByText("Not linked")).toBeNull();
  });

  it.each([
    { name: "is refused", answer: refusesWith({ status: 500 }) },
    {
      name: "never gets through",
      answer: (() => Promise.reject(new TypeError("Failed to fetch"))) as never,
    },
  ])(
    "offers another try when loading $name, without a toast as well",
    async ({ answer }) => {
      listAccounts
        .mockImplementationOnce(answer)
        .mockImplementation(answersWith([accountFixture("google")]));
      renderMethods();

      await screen.findByText(FAILED);
      expect(screen.queryByText("Not linked")).toBeNull();
      expect(toastError).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole("button", { name: "Try again" }));

      (await row("Google")).getByText("Linked");
      expect(screen.queryByText(FAILED)).toBeNull();
    }
  );

  it("is forgotten on signing out", async () => {
    listAccounts.mockImplementation(answersWith([accountFixture("google")]));
    const queryClient = queryClientWithoutRetries();
    const { unmount } = renderMethods(true, queryClient);
    (await row("Google")).getByText("Linked");
    unmount();

    forgetAccount(queryClient);
    listAccounts.mockImplementation(neverSettles as never);
    const { container } = renderMethods(true, queryClient);

    await waitFor(() => {
      expect(container.querySelector("[data-slot=skeleton]")).not.toBeNull();
    });
    expect(screen.queryByText("Linked")).toBeNull();
  });
});
