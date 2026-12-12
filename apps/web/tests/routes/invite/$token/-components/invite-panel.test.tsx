import { ORPCError } from "@orpc/client";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";
import { InvitePanel } from "@/routes/invite/$token/-components/invite-panel";
import { createQueryClient } from "@/utils/query-client";

import { renderWithRouter } from "../../../../render-with-router";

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
  authClient: { signOut: vi.fn() },
}));

const TOKEN = "tok_abc";
const BACK_HERE = "redirect=%2Finvite%2Ftok_abc";

beforeEach(() => {
  accept.mockReset();
  toastError.mockReset();
  vi.mocked(authClient.signOut).mockReset();
});

describe("InvitePanel", () => {
  it("asks a signed-out visitor to sign in, then brings them back", async () => {
    renderWithRouter(<InvitePanel signedInAs={null} token={TOKEN} />);

    await screen.findByRole("heading", { name: "You're invited to an event" });
    const signUp = screen.getByRole("link", { name: "Create an account" });
    const signIn = screen.getByRole("link", { name: "Sign in" });

    expect(signUp.getAttribute("href")).toBe(`/login?mode=signup&${BACK_HERE}`);
    expect(signIn.getAttribute("href")).toBe(`/login?mode=signin&${BACK_HERE}`);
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
    const signIn = screen.getByRole("link", { name: "Sign in" });

    expect(signIn.getAttribute("href")).toBe(`/login?mode=signin&${BACK_HERE}`);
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
