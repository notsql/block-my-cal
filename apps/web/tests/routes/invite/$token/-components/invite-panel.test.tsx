import { ORPCError } from "@orpc/client";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { UNREACHABLE } from "@/lib/auth-answer";
import { authClient } from "@/lib/auth-client";
import { currentSession } from "@/lib/session";
import { InvitePanel } from "@/routes/invite/$token/-components/invite-panel";
import { createQueryClient } from "@/utils/query-client";

import { answersWith, refusesWith } from "../../../../auth-answers";
import {
  cacheAccountData,
  holdsAllAccountData,
  watchAccountDataAtNavigation,
} from "../../../../cached-account";
import { renderWithRouter } from "../../../../render-with-router";
import {
  signedInAs,
  watchSessionAtNavigation,
} from "../../../../session-at-navigation";

const { accept, toastError } = vi.hoisted(() => ({
  accept: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("sonner", () => ({ toast: { error: toastError } }));

vi.mock("@/utils/orpc", () => ({
  orpc: {
    eventMember: {
      acceptInvite: {
        queryOptions: ({ input }: { input: object }) => ({
          queryKey: ["eventMember", "acceptInvite", input],
          queryFn: () => accept(input),
        }),
      },
    },
  },
}));

vi.mock("@/lib/auth-client", () => ({
  authClient: { getSession: vi.fn(), signOut: vi.fn() },
}));

const TOKEN = "tok_abc";
const BACK_HERE = "redirect=%2Finvite%2Ftok_abc";

beforeEach(() => {
  accept.mockReset();
  toastError.mockReset();
  vi.mocked(authClient.getSession).mockReset();
  vi.mocked(authClient.signOut).mockReset();
});

describe("InvitePanel", () => {
  it("asks a signed-out visitor to continue, then brings them back", async () => {
    renderWithRouter(<InvitePanel signedInAs={null} token={TOKEN} />);

    await screen.findByRole("heading", { name: "You're invited to an event" });
    const next = screen.getByRole("link", { name: "Continue" });

    expect(next.getAttribute("href")).toBe(`/login?${BACK_HERE}`);
    expect(
      screen.queryByRole("link", { name: "Create an account" })
    ).toBeNull();
    expect(screen.queryByRole("link", { name: "Sign in" })).toBeNull();
    expect(accept).not.toHaveBeenCalled();
  });

  it("accepts the invitation and opens the event", async () => {
    accept.mockResolvedValue({ eventId: "evt_1" });
    const { router } = renderWithRouter(
      <InvitePanel signedInAs="ada@example.com" token={TOKEN} />
    );

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/events/evt_1");
    });
    expect(accept).toHaveBeenCalledExactlyOnceWith({ token: TOKEN });
  });

  it("says when the invitation is for another email address", async () => {
    vi.mocked(authClient.signOut).mockImplementation(
      answersWith({ success: true })
    );
    accept.mockRejectedValue(
      new ORPCError("FORBIDDEN", {
        message: "This invitation is for another email address",
      })
    );
    renderWithRouter(
      <InvitePanel signedInAs="ada@example.com" token={TOKEN} />
    );

    await screen.findByRole("heading", {
      name: "This invitation is for someone else",
    });
    screen.getByText("ada@example.com", { exact: false });
    fireEvent.click(
      screen.getByRole("button", { name: "Sign in with another account" })
    );

    expect(authClient.signOut).toHaveBeenCalledOnce();
  });

  const switchAccount = async () => {
    accept.mockRejectedValue(
      new ORPCError("FORBIDDEN", {
        message: "This invitation is for another email address",
      })
    );
    vi.mocked(authClient.getSession)
      .mockResolvedValueOnce(signedInAs("ada@example.com"))
      .mockResolvedValue({ data: null, error: null } as never);
    const queryClient = createQueryClient();
    await currentSession(queryClient);
    cacheAccountData(queryClient);

    const { router } = renderWithRouter(
      <InvitePanel signedInAs="ada@example.com" token={TOKEN} />,
      `/invite/${TOKEN}`,
      queryClient
    );
    const button = await screen.findByRole("button", {
      name: "Sign in with another account",
    });
    const accountDataAtNavigation = watchAccountDataAtNavigation(
      router,
      queryClient
    );
    const sessionAtNavigation = watchSessionAtNavigation(router, queryClient);

    fireEvent.click(button);

    return {
      accountDataAtNavigation,
      queryClient,
      router,
      sessionAtNavigation,
    };
  };

  it("forgets everything about the account before leaving to sign in with another account", async () => {
    vi.mocked(authClient.signOut).mockImplementation(
      answersWith({ success: true })
    );

    const { accountDataAtNavigation, router, sessionAtNavigation } =
      await switchAccount();

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/login");
    });
    expect(router.state.location.search).toEqual({
      redirect: `/invite/${TOKEN}`,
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

      const { queryClient, router } = await switchAccount();

      await waitFor(() => {
        expect(toastError).toHaveBeenCalledExactlyOnceWith(message);
      });
      expect(authClient.signOut).toHaveBeenCalledOnce();
      expect(holdsAllAccountData(queryClient)).toBe(true);
      expect(await currentSession(queryClient)).toEqual(
        signedInAs("ada@example.com")
      );
      expect(router.state.location.pathname).toBe(`/invite/${TOKEN}`);
    }
  );

  it("says when the invitation no longer works", async () => {
    accept.mockRejectedValue(
      new ORPCError("NOT_FOUND", { message: "Invitation not found" })
    );
    renderWithRouter(
      <InvitePanel signedInAs="ada@example.com" token={TOKEN} />
    );

    await screen.findByRole("heading", {
      name: "This invitation no longer works",
    });
    screen.getByRole("link", { name: "Go to my events" });
  });

  it("explains a failed invitation once, without a toast on top", async () => {
    accept.mockRejectedValue(
      new ORPCError("NOT_FOUND", { message: "Invitation not found" })
    );
    renderWithRouter(
      <InvitePanel signedInAs="ada@example.com" token={TOKEN} />,
      "/",
      createQueryClient()
    );

    await screen.findByRole("heading", {
      name: "This invitation no longer works",
    });

    expect(toastError).not.toHaveBeenCalled();
  });

  it("asks them to sign in again when their session has ended", async () => {
    accept.mockRejectedValue(new ORPCError("UNAUTHORIZED"));
    renderWithRouter(
      <InvitePanel signedInAs="ada@example.com" token={TOKEN} />
    );

    await screen.findByRole("heading", { name: "You're invited to an event" });
    const next = screen.getByRole("link", { name: "Continue" });

    expect(next.getAttribute("href")).toBe(`/login?${BACK_HERE}`);
  });

  it("offers a retry when the server can't be reached", async () => {
    accept
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce({ eventId: "evt_1" });
    const { router } = renderWithRouter(
      <InvitePanel signedInAs="ada@example.com" token={TOKEN} />
    );

    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/events/evt_1");
    });
  });
});
