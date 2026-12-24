import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";
import { currentSession } from "@/lib/session";
import { NameForm } from "@/routes/_auth/account/-components/name-form";
import { createQueryClient } from "@/utils/query-client";

import { answersWith, refusesWith } from "../../../../auth-answers";
import {
  cacheAccountData,
  holdsAllAccountData,
} from "../../../../cached-account";
import { neverSettles } from "../../../../cached-list";
import { renderWithRouter } from "../../../../render-with-router";
import { signedInAs } from "../../../../session-at-navigation";

const { toastSuccess } = vi.hoisted(() => ({ toastSuccess: vi.fn() }));

vi.mock("sonner", () => ({ toast: { success: toastSuccess, error: vi.fn() } }));

vi.mock("@/lib/auth-client", () => ({
  authClient: { getSession: vi.fn(), updateUser: vi.fn() },
}));

const EMAIL = "ada@example.com";
const UNREACHABLE =
  "We couldn't reach notcal. Check your connection and try again.";

const getSession = vi.mocked(authClient.getSession);
const updateUser = vi.mocked(authClient.updateUser);

const nameField = () =>
  screen.findByRole<HTMLInputElement>("textbox", { name: "Name" });

const saveName = async (name: string) => {
  fireEvent.change(await nameField(), { target: { value: name } });
  fireEvent.click(screen.getByRole("button", { name: "Save name" }));
};

beforeEach(() => {
  toastSuccess.mockReset();
  updateUser.mockReset().mockImplementation(answersWith({ status: true }));
  getSession.mockReset().mockResolvedValue(signedInAs(EMAIL, "Ada"));
});

describe("NameForm", () => {
  it("holds the current name", async () => {
    renderWithRouter(<NameForm name="Ada" />);

    const field = await nameField();

    expect(field.value).toBe("Ada");
    expect(field.getAttribute("autocomplete")).toBe("name");
    screen.getByRole("button", { name: "Save name" });
  });

  it.each([
    { typed: "", message: "Enter your name" },
    { typed: "   ", message: "Enter your name" },
    {
      typed: "a".repeat(101),
      message: "Keep your name under 100 characters",
    },
  ])("answers '$typed' with: $message", async ({ typed, message }) => {
    renderWithRouter(<NameForm name="Ada" />);

    await saveName(typed);

    await screen.findByText(message);
    expect(updateUser).not.toHaveBeenCalled();
  });

  it.each([
    { name: "without the spaces around it", typed: "  Ada Lovelace " },
    { name: "of exactly 100 characters", typed: "a".repeat(100) },
  ])("saves a name $name and says so", async ({ typed }) => {
    renderWithRouter(<NameForm name="Ada" />);

    await saveName(typed);

    await waitFor(() => {
      expect(toastSuccess.mock.calls[0]?.[0]).toBe("Name saved");
    });
    expect(updateUser).toHaveBeenCalledOnce();
    expect(updateUser.mock.calls[0]?.[0]).toMatchObject({ name: typed.trim() });
  });

  it.each(["Ada", "  Ada "])(
    "sends nothing for the unchanged name '%s', but does for the next change",
    async (typed) => {
      renderWithRouter(<NameForm name="Ada" />);

      await saveName(typed);
      await saveName("Grace");

      await waitFor(() => {
        expect(updateUser).toHaveBeenCalled();
      });
      expect(updateUser).toHaveBeenCalledOnce();
      expect(updateUser.mock.calls[0]?.[0]).toMatchObject({ name: "Grace" });
    }
  );

  it("says it is saving meanwhile", async () => {
    updateUser.mockImplementation(neverSettles as never);
    renderWithRouter(<NameForm name="Ada" />);

    await saveName("Grace");

    const button = await screen.findByRole<HTMLButtonElement>("button", {
      name: "Saving…",
    });
    expect(button.disabled).toBe(true);
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it("makes the next session check return the new name and keeps other cached data", async () => {
    const queryClient = createQueryClient();
    await currentSession(queryClient);
    cacheAccountData(queryClient);
    const renamed = signedInAs(EMAIL, "Grace");
    getSession.mockResolvedValue(renamed);
    renderWithRouter(<NameForm name="Ada" />, "/account", queryClient);

    await saveName("Grace");

    await waitFor(async () => {
      expect(await currentSession(queryClient)).toEqual(renamed);
    });
    expect(holdsAllAccountData(queryClient)).toBe(true);
  });

  it.each([
    {
      name: "the server's reason",
      answer: refusesWith({ message: "Not allowed", statusText: "Forbidden" }),
      message: "Not allowed",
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
  ])(
    "keeps the typed name and shows $name on failure",
    async ({ answer, message }) => {
      updateUser.mockImplementation(answer);
      renderWithRouter(<NameForm name="Ada" />);

      await saveName("Grace");

      const alert = await screen.findByRole("alert");
      expect(alert.textContent).toBe(message);
      expect((await nameField()).value).toBe("Grace");
      expect(toastSuccess).not.toHaveBeenCalled();
      await screen.findByRole("button", { name: "Save name" });
    }
  );
});
