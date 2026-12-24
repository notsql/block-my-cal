import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";
import { currentSession } from "@/lib/session";
import { WelcomePanel } from "@/routes/welcome/-components/welcome-panel";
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
  authClient: { getSession: vi.fn(), updateUser: vi.fn() },
}));

const UNREACHABLE =
  "We couldn't reach notcal. Check your connection and try again.";

const updateUser = vi.mocked(authClient.updateUser);

const submitName = async (name: string) => {
  fireEvent.change(await screen.findByRole("textbox", { name: "Name" }), {
    target: { value: name },
  });
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
};

beforeEach(() => {
  updateUser.mockReset().mockImplementation(answersWith({ status: true }));
  vi.mocked(authClient.getSession)
    .mockReset()
    .mockResolvedValue(signedInAs("ada@example.com", "Ada Lovelace"));
});

describe("WelcomePanel", () => {
  it("asks for a name and says who sees it", async () => {
    renderWithRouter(<WelcomePanel />);

    await screen.findByRole("heading", { name: "What's your name?" });
    screen.getByText("Organisers and guests see it on events and invitations.");
    const name = screen.getByRole("textbox", { name: "Name" });
    expect(name.getAttribute("autocomplete")).toBe("name");
  });

  it.each([
    { typed: "", message: "Enter your name" },
    { typed: "   ", message: "Enter your name" },
    {
      typed: "a".repeat(101),
      message: "Keep your name under 100 characters",
    },
  ])("answers '$typed' with: $message", async ({ typed, message }) => {
    renderWithRouter(<WelcomePanel />);

    await submitName(typed);

    await screen.findByText(message);
    expect(updateUser).not.toHaveBeenCalled();
  });

  it.each([
    { name: "without the spaces around it", typed: "  Ada Lovelace " },
    { name: "of exactly 100 characters", typed: "a".repeat(100) },
  ])("saves a name $name", async ({ typed }) => {
    renderWithRouter(<WelcomePanel />);

    await submitName(typed);

    await waitFor(() => {
      expect(updateUser).toHaveBeenCalledOnce();
    });
    expect(updateUser.mock.calls[0]?.[0]).toMatchObject({ name: typed.trim() });
  });

  it("says it is saving meanwhile", async () => {
    updateUser.mockImplementation(neverSettles as never);
    renderWithRouter(<WelcomePanel />);

    await submitName("Ada Lovelace");

    const button = await screen.findByRole<HTMLButtonElement>("button", {
      name: "Saving…",
    });
    expect(button.disabled).toBe(true);
  });

  // The session remembered from before has no name, and would send them straight back here.
  it.each([
    { redirect: undefined, lands: "/events" },
    { redirect: "/invite/tok_abc", lands: "/invite/tok_abc" },
  ])(
    "forgets the cached account, then goes to $lands",
    async ({ redirect, lands }) => {
      vi.mocked(authClient.getSession)
        .mockReset()
        .mockResolvedValueOnce(signedInAs("before@example.com", ""))
        .mockResolvedValue(signedInAs("after@example.com", "Ada Lovelace"));
      const queryClient = createQueryClient();
      await currentSession(queryClient);
      cacheAccountData(queryClient);
      const { router } = renderWithRouter(
        <WelcomePanel redirect={redirect} />,
        "/welcome",
        queryClient
      );
      await screen.findByRole("textbox", { name: "Name" });
      const accountData = watchAccountDataAtNavigation(router, queryClient);
      const session = watchSessionAtNavigation(router, queryClient);

      await submitName("Ada Lovelace");

      await waitFor(() => {
        expect(router.state.location.pathname).toBe(lands);
      });
      expect(accountData()).toEqual([]);
      expect(await session()).toBe("after@example.com");
    }
  );

  it.each([
    {
      name: "the server's reason",
      error: { message: "Not allowed", statusText: "Forbidden" },
      message: "Not allowed",
    },
    {
      name: "a plain message when there is no reason",
      error: { statusText: "Bad Gateway" },
      message: UNREACHABLE,
    },
  ])("stays put and shows $name on failure", async ({ error, message }) => {
    updateUser.mockImplementation(refusesWith(error));
    const queryClient = createQueryClient();
    cacheAccountData(queryClient);
    const { router } = renderWithRouter(
      <WelcomePanel redirect="/invite/tok_abc" />,
      "/welcome",
      queryClient
    );

    await submitName("Ada Lovelace");

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe(message);
    expect(router.state.location.pathname).toBe("/welcome");
    expect(holdsAllAccountData(queryClient)).toBe(true);
  });
});
