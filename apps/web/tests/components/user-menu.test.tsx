import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { beforeEach, describe, expect, it, vi } from "vitest";

import UserMenu from "@/components/user-menu";
import { UNREACHABLE } from "@/lib/auth-answer";
import { authClient } from "@/lib/auth-client";
import { avatarFor } from "@/lib/avatar";
import { currentSession } from "@/lib/session";
import { createQueryClient } from "@/utils/query-client";

import { answersWith, refusesWith } from "../auth-answers";
import {
  cacheAccountData,
  holdsAllAccountData,
  watchAccountDataAtNavigation,
} from "../cached-account";
import { applyPhoneStyles, showsText } from "../phone-styles";
import { renderWithRouter } from "../render-with-router";
import { signedInAs, watchSessionAtNavigation } from "../session-at-navigation";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock("@/lib/auth-client", () => ({
  authClient: {
    getSession: vi.fn(),
    signOut: vi.fn(),
    useSession: () => ({
      data: { user: { email: "ada@example.com", id: "user-ada", name: "Ada" } },
      isPending: false,
    }),
  },
}));

const ada = signedInAs("ada@example.com");

beforeEach(() => {
  vi.mocked(authClient.getSession).mockReset();
  vi.mocked(authClient.signOut).mockReset();
  vi.mocked(toast.error).mockReset();
});

const openMenu = async () => {
  const { router } = renderWithRouter(<UserMenu />, "/start");
  fireEvent.click(await screen.findByRole("button", { name: "Ada" }));

  return { menu: await screen.findByRole("menu"), router };
};

const signOut = async () => {
  vi.mocked(authClient.getSession)
    .mockResolvedValueOnce(ada)
    .mockResolvedValue({ data: null, error: null } as never);
  const queryClient = createQueryClient();
  await currentSession(queryClient);
  cacheAccountData(queryClient);

  const { router } = renderWithRouter(<UserMenu />, "/events", queryClient);
  const trigger = await screen.findByRole("button", { name: "Ada" });
  const accountDataAtNavigation = watchAccountDataAtNavigation(
    router,
    queryClient
  );
  const sessionAtNavigation = watchSessionAtNavigation(router, queryClient);

  fireEvent.click(trigger);
  fireEvent.click(await screen.findByRole("menuitem", { name: "Sign out" }));

  return { accountDataAtNavigation, queryClient, router, sessionAtNavigation };
};

describe("UserMenu", () => {
  it("forgets everything about the account before leaving for the home page", async () => {
    vi.mocked(authClient.signOut).mockImplementation(
      answersWith({ success: true })
    );

    const { accountDataAtNavigation, router, sessionAtNavigation } =
      await signOut();

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/");
    });
    expect(accountDataAtNavigation()).toEqual([]);
    expect(await sessionAtNavigation()).toBeUndefined();
  });

  it.each([
    {
      failure: "the server refuses with a message",
      answer: refusesWith({ message: "Try again later", status: 500 }),
      message: "Try again later",
    },
    {
      failure: "the server refuses without a message",
      answer: refusesWith({ status: 500, statusText: "Server Error" }),
      message: UNREACHABLE,
    },
    {
      failure: "the request never gets through",
      answer: (() => Promise.reject(new TypeError("Failed to fetch"))) as never,
      message: UNREACHABLE,
    },
  ])(
    "stays put, keeps the cache and says why when $failure",
    async ({ answer, message }) => {
      vi.mocked(authClient.signOut).mockImplementation(answer);

      const { queryClient, router } = await signOut();

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledExactlyOnceWith(message);
      });
      expect(authClient.signOut).toHaveBeenCalledOnce();
      expect(holdsAllAccountData(queryClient)).toBe(true);
      expect(await currentSession(queryClient)).toEqual(ada);
      expect(router.state.location.pathname).toBe("/events");
    }
  );

  it("shows the person's small avatar in the trigger, named by their name alone", async () => {
    renderWithRouter(<UserMenu />);

    const trigger = await screen.findByRole("button", { name: "Ada" });
    const avatar = await within(trigger).findByAltText("");

    expect(avatar.getAttribute("src")).toBe(avatarFor("user-ada"));
    expect(avatar.closest("[data-size]")?.getAttribute("data-size")).toBe("sm");
  });

  it("hides the visible name on a phone only when compact, and keeps it as the accessible name", async () => {
    applyPhoneStyles();
    const { unmount } = renderWithRouter(<UserMenu />);
    const regular = await screen.findByRole("button", { name: "Ada" });
    expect(showsText(regular, "Ada")).toBe(true);
    unmount();

    renderWithRouter(<UserMenu compact />);
    const compact = await screen.findByRole("button", { name: "Ada" });

    expect(showsText(compact, "Ada")).toBe(false);
    await within(compact).findByAltText("");

    fireEvent.click(compact);
    const menu = await screen.findByRole("menu");

    within(menu).getByText("Ada");
    within(menu).getByText("ada@example.com");
    expect(
      within(menu)
        .getAllByRole("menuitem")
        .map((item) => item.textContent)
    ).toEqual(["My events", "Account", "Settings", "Sign out"]);
  });

  it("opens with who is signed in, above the items", async () => {
    const { menu } = await openMenu();
    const face = await within(menu).findByAltText("");
    const [firstItem] = within(menu).getAllByRole("menuitem");
    const inOrder = [...menu.querySelectorAll("*")];

    expect(face.getAttribute("src")).toBe(avatarFor("user-ada"));
    for (const part of [
      face,
      within(menu).getByText("Ada"),
      within(menu).getByText("ada@example.com"),
    ]) {
      expect(part.closest('[role="menuitem"]')).toBeNull();
      expect(inOrder.indexOf(part)).toBeLessThan(
        inOrder.indexOf(firstItem as HTMLElement)
      );
    }
  });

  it("lists the pages, then a separator, then Sign out, each item with a hidden icon", async () => {
    const { menu } = await openMenu();
    const items = within(menu).getAllByRole("menuitem");
    const lastPage = within(menu).getByRole("menuitem", { name: "Settings" });
    const signOutItem = within(menu).getByRole("menuitem", {
      name: "Sign out",
    });
    const rows = [
      ...menu.querySelectorAll('[role="menuitem"], [role="separator"]'),
    ];

    expect(items.map((item) => item.textContent)).toEqual([
      "My events",
      "Account",
      "Settings",
      "Sign out",
    ]);
    expect(
      rows
        .slice(rows.indexOf(lastPage) + 1, rows.indexOf(signOutItem))
        .map((row) => row.getAttribute("role"))
    ).toEqual(["separator"]);
    for (const item of items) {
      expect(item.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
    }
  });

  it.each([
    { name: "My events", path: "/events" },
    { name: "Account", path: "/account" },
    { name: "Settings", path: "/settings" },
  ])(
    "links $name to $path and closes on choosing it",
    async ({ name, path }) => {
      const { router } = await openMenu();
      const item = screen.getByRole("menuitem", { name });

      expect(item.tagName).toBe("A");
      expect(item.getAttribute("href")).toBe(path);

      fireEvent.click(item);

      await waitFor(() => {
        expect(router.state.location.pathname).toBe(path);
        expect(screen.queryByRole("menu")).toBeNull();
      });
    }
  );
});
