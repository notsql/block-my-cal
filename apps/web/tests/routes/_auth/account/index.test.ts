import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";
import { avatarFor } from "@/lib/avatar";
import { Route } from "@/routes/_auth/account/index";
import { Route as AuthRoute } from "@/routes/_auth/route";

import { resetCalls } from "../../../account-orpc-mock";
import { answersWith } from "../../../auth-answers";
import { headMeta } from "../../../head-meta";
import { openRoute } from "../../../open-routes";
import { signedInAs } from "../../../session-at-navigation";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../../account-orpc-mock")).orpcMock
);

vi.mock("@/lib/auth-client", () => ({
  authClient: {
    emailOtp: { sendVerificationOtp: vi.fn(), verifyEmail: vi.fn() },
    getSession: vi.fn(),
    updateUser: vi.fn(),
    useSession: vi.fn(),
  },
}));

const EMAIL = "ada@example.com";

const updateUser = vi.mocked(authClient.updateUser);

const signedOut = { data: null, error: null } as never;

// What the server holds, so a page that asks again sees what was saved.
const account = { name: "Ada", verified: false };

const session = () =>
  signedInAs(EMAIL, account.name, account.verified, {
    id: "user-ada",
    image: "https://lh3.googleusercontent.com/a/ada",
  });

const openAccount = async () =>
  await openRoute({
    address: "/account",
    blank: ["/events", "/login", "/welcome"],
    id: "/account/",
    layout: { id: "/_auth", route: AuthRoute },
    path: "/account/",
    route: Route,
  });

const nameField = () =>
  screen.findByRole<HTMLInputElement>("textbox", { name: "Name" });

const saveName = (name: string) => {
  fireEvent.change(screen.getByRole("textbox", { name: "Name" }), {
    target: { value: name },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save name" }));
};

beforeEach(() => {
  account.name = "Ada";
  account.verified = false;
  resetCalls();
  vi.mocked(authClient.getSession)
    .mockReset()
    .mockImplementation((async () => await session()) as never);
  vi.mocked(authClient.useSession)
    .mockReset()
    .mockImplementation((() => ({
      ...(session() as object),
      isPending: false,
    })) as never);
  updateUser.mockReset().mockImplementation((async (
    body: { name: string },
    options: unknown
  ) => {
    account.name = body.name;

    return await (answersWith({ status: true }) as typeof updateUser)(
      body,
      options as never
    );
  }) as never);
});

describe("the account page", () => {
  it("is titled Account", async () => {
    const head = await Route.options.head?.({} as never);

    expect(headMeta(head?.meta).title).toBe("Account · notcal");
  });

  it("shows the signed-in person's name and email under the app bar", async () => {
    await openAccount();

    await screen.findByRole("heading", { level: 1, name: "Account" });
    screen.getByRole("banner");
    expect((await nameField()).value).toBe("Ada");
    screen.getByText(EMAIL);
    screen.getByText("Not verified");
    screen.getByRole("button", { name: "Verify email" });
  });

  it("shows the generated picture first, with nothing to change it", async () => {
    await openAccount();

    const picture = await screen.findByRole("region", { name: "Picture" });
    const image = await within(picture).findByAltText("");

    expect(screen.getAllByRole("region")[0]).toBe(picture);
    // Not the picture Google gave.
    expect(image.getAttribute("src")).toBe(avatarFor("user-ada"));
    expect(image.closest("[data-size]")?.getAttribute("data-size")).toBe("lg");
    within(picture).getByText(
      "Made for you from your account. It can't be changed."
    );
    expect(
      picture.querySelectorAll("a, button, input, select, textarea")
    ).toHaveLength(0);
  });

  it("ends with deleting the account, confirmed with the signed-in address", async () => {
    await openAccount();

    const section = await screen.findByRole("region", {
      name: "Delete account",
    });
    expect(screen.getAllByRole("region").at(-1)).toBe(section);
    fireEvent.click(
      await within(section).findByRole("button", { name: "Delete account" })
    );

    const dialog = await screen.findByRole("alertdialog");
    within(dialog).getByRole("textbox", { name: `Type ${EMAIL} to confirm` });
  });

  it("shows a verified email as verified", async () => {
    account.verified = true;

    await openAccount();

    await screen.findByText("Verified");
    expect(screen.queryByRole("button", { name: "Verify email" })).toBeNull();
  });

  it.each([
    { who: "a signed-out visitor", answer: signedOut, lands: "/login" },
    {
      who: "somebody with no name",
      answer: signedInAs(EMAIL, ""),
      lands: "/welcome",
    },
  ])("sends $who to $lands", async ({ answer, lands }) => {
    vi.mocked(authClient.getSession).mockReset().mockResolvedValue(answer);

    const { router } = await openAccount();

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(lands);
    });
  });

  it("shows the saved name on coming back to the page", async () => {
    const { router } = await openAccount();
    await nameField();
    saveName("Grace");
    await waitFor(() => {
      expect(updateUser).toHaveBeenCalledOnce();
    });
    await screen.findByRole("button", { name: "Save name" });

    await act(async () => {
      await router.navigate({ to: "/events" } as never);
    });
    expect(screen.queryByRole("textbox", { name: "Name" })).toBeNull();
    await act(async () => {
      await router.navigate({ to: "/account" } as never);
    });

    expect((await nameField()).value).toBe("Grace");
  });

  // The old name is a change again once a new one is saved.
  it("can change the name back after saving a new one", async () => {
    await openAccount();
    await nameField();
    saveName("Grace");
    await waitFor(() => {
      expect(updateUser).toHaveBeenCalledOnce();
    });

    await waitFor(() => {
      saveName("Ada");
      expect(updateUser.mock.lastCall?.[0]).toMatchObject({ name: "Ada" });
    });
  });
});
