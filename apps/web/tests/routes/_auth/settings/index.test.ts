import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";
import { Route as AuthRoute } from "@/routes/_auth/route";
import { Route } from "@/routes/_auth/settings/index";

import { resetCalls } from "../../../account-orpc-mock";
import { answersWith } from "../../../auth-answers";
import { headMeta } from "../../../head-meta";
import { openRoute } from "../../../open-routes";
import { pickSelectOption, selectedOption } from "../../../pick-select-option";
import { signedInAs } from "../../../session-at-navigation";
import {
  select,
  sessionFixture,
  stubLocalTimeZone,
} from "../../../settings-fixtures";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../../account-orpc-mock")).orpcMock
);

vi.mock("@/lib/auth-client", () => ({
  authClient: {
    getSession: vi.fn(),
    listSessions: vi.fn(),
    revokeOtherSessions: vi.fn(),
    updateUser: vi.fn(),
    useSession: vi.fn(),
  },
}));

const EMAIL = "ada@example.com";
const DEFAULTS = { dateFormat: "dmy", timeFormat: "24h", weekStart: "monday" };

// What the server holds, so an app that asks again sees what was saved.
let stored: object = DEFAULTS;

const session = () => signedInAs(EMAIL, "Ada", true, { preferences: stored });

const openSettings = async () =>
  await openRoute({
    address: "/settings",
    blank: ["/account", "/events", "/login", "/welcome"],
    id: "/settings/",
    layout: { id: "/_auth", route: AuthRoute },
    path: "/settings/",
    route: Route,
  });

beforeEach(() => {
  stubLocalTimeZone("Asia/Singapore");
  stored = DEFAULTS;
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
  vi.mocked(authClient.listSessions)
    .mockReset()
    .mockImplementation(answersWith([sessionFixture()]));
  vi.mocked(authClient.updateUser)
    .mockReset()
    .mockImplementation((async (body: object, options: unknown) => {
      stored = { ...stored, ...body };

      return await (
        answersWith({ status: true }) as (
          ...input: unknown[]
        ) => Promise<unknown>
      )(body, options);
    }) as never);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("the settings page", () => {
  it("is titled Settings", async () => {
    const head = await Route.options.head?.({} as never);

    expect(headMeta(head?.meta).title).toBe("Settings · notcal");
  });

  it("shows its three sections under the app bar", async () => {
    await openSettings();

    await screen.findByRole("heading", { level: 1, name: "Settings" });
    screen.getByRole("banner");
    within(screen.getByRole("region", { name: "Preferences" })).getByRole(
      "combobox",
      { name: "Date format" }
    );
    const methods = within(
      screen.getByRole("region", { name: "Sign-in methods" })
    );
    await methods.findByRole("button", { name: `Unlink Google ${EMAIL}` });
    methods.getByText("Emailed code");
    const devices = within(screen.getByRole("region", { name: "Devices" }));
    await devices.findByText("This device");
  });

  it("follows the signed-in person's saved preferences", async () => {
    stored = { dateFormat: "ymd", timeFormat: "12h", weekStart: "sunday" };

    await openSettings();

    await screen.findByText("Last active 2027-01-08 6:05 pm");
    expect(await selectedOption("Date format")).toBe("2027-12-31");
    expect(await selectedOption("Time format")).toBe("6:30 pm");
    expect(await selectedOption("Week starts on")).toBe("Sunday");
  });

  // A cookie from before there were preferences, or a server that does not know them yet.
  it("uses the defaults for a session without preferences", async () => {
    stored = {};

    await openSettings();

    await screen.findByText("Last active 08/01/2027 18:05");
    expect(await selectedOption("Date format")).toBe("31/12/2027");
    expect(await selectedOption("Time format")).toBe("18:30");
    expect(await selectedOption("Week starts on")).toBe("Monday");
  });

  it("uses a new choice across the page straight away, and keeps earlier ones", async () => {
    await openSettings();
    await screen.findByText("Last active 08/01/2027 18:05");

    await pickSelectOption("Time format", "6:30 pm");
    await screen.findByText("Last active 08/01/2027 6:05 pm");
    await waitFor(async () => {
      expect((await select("Date format")).hasAttribute("disabled")).toBe(
        false
      );
    });
    await pickSelectOption("Date format", "12/31/2027");

    await screen.findByText("Last active 01/08/2027 6:05 pm");
    expect(await selectedOption("Date format")).toBe("12/31/2027");
    expect(await selectedOption("Time format")).toBe("6:30 pm");
  });

  it("sends a signed-out visitor to sign in", async () => {
    vi.mocked(authClient.getSession)
      .mockReset()
      .mockResolvedValue({ data: null, error: null } as never);

    const { router } = await openSettings();

    await waitFor(() => {
      expect(router.state.location.pathname).toBe("/login");
    });
  });
});
