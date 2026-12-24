import type { Preferences } from "@bmc/models/user";
import { DEFAULT_PREFERENCES } from "@bmc/models/user";
import { screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authClient } from "@/lib/auth-client";
import { currentSession } from "@/lib/session";
import { PreferencesForm } from "@/routes/_auth/settings/-components/preferences-form";

import { answersWith, refusesWith } from "../../../../auth-answers";
import { neverSettles } from "../../../../cached-list";
import {
  openSelect,
  pickSelectOption,
  selectedOption,
} from "../../../../pick-select-option";
import { renderWithRouter } from "../../../../render-with-router";
import { signedInAs } from "../../../../session-at-navigation";
import {
  isDisabled,
  queryClientWithoutRetries,
  select,
  UNREACHABLE,
} from "../../../../settings-fixtures";

const { toastSuccess } = vi.hoisted(() => ({ toastSuccess: vi.fn() }));

vi.mock("sonner", () => ({ toast: { success: toastSuccess, error: vi.fn() } }));

vi.mock("@/lib/auth-client", () => ({
  authClient: { getSession: vi.fn(), updateUser: vi.fn() },
}));

const getSession = vi.mocked(authClient.getSession);
const updateUser = vi.mocked(authClient.updateUser);

const NAMES = ["Date format", "Time format", "Week starts on"];

const renderForm = (preferences: Preferences = DEFAULT_PREFERENCES) => {
  const queryClient = queryClientWithoutRetries();
  renderWithRouter(
    <PreferencesForm preferences={preferences} />,
    "/settings",
    queryClient
  );

  return queryClient;
};

beforeEach(() => {
  toastSuccess.mockReset();
  updateUser.mockReset().mockImplementation(answersWith({ status: true }));
  getSession.mockReset().mockResolvedValue(signedInAs("ada@example.com"));
});

describe("PreferencesForm", () => {
  it.each([
    {
      preferences: DEFAULT_PREFERENCES,
      shown: ["31/12/2027", "18:30", "Monday"],
    },
    {
      preferences: {
        dateFormat: "ymd",
        timeFormat: "12h",
        weekStart: "sunday",
      } as const,
      shown: ["2027-12-31", "6:30 pm", "Sunday"],
    },
  ])("shows the saved choices as $shown", async ({ preferences, shown }) => {
    renderForm(preferences);

    expect(await Promise.all(NAMES.map(selectedOption))).toEqual(shown);
    screen.getByText(
      "Used on your own screens. Guests and emails always see 31/12/2027 and 18:30."
    );
  });

  it.each([
    {
      name: "Date format",
      options: ["31/12/2027", "12/31/2027", "2027-12-31"],
    },
    { name: "Time format", options: ["18:30", "6:30 pm"] },
    { name: "Week starts on", options: ["Monday", "Sunday"] },
  ])("offers $options as the $name", async ({ name, options }) => {
    renderForm();

    const list = await openSelect(name);

    expect(
      within(list)
        .getAllByRole("option")
        .map(({ textContent }) => textContent)
    ).toEqual(options);
  });

  it.each([
    {
      name: "Date format",
      option: "12/31/2027",
      saved: { dateFormat: "mdy" },
    },
    {
      name: "Date format",
      option: "2027-12-31",
      saved: { dateFormat: "ymd" },
    },
    { name: "Time format", option: "6:30 pm", saved: { timeFormat: "12h" } },
    {
      name: "Week starts on",
      option: "Sunday",
      saved: { weekStart: "sunday" },
    },
  ])(
    "saves $option as the $name at once, and nothing else",
    async ({ name, option, saved }) => {
      renderForm();

      await pickSelectOption(name, option);

      await waitFor(() => {
        expect(toastSuccess.mock.calls[0]?.[0]).toBe("Preferences saved");
      });
      expect(updateUser).toHaveBeenCalledOnce();
      const { fetchOptions: _callbacks, ...body } = (updateUser.mock
        .calls[0]?.[0] ?? {}) as Record<string, unknown>;
      expect(body).toEqual(saved);
      expect(screen.queryByRole("alert")).toBeNull();
    }
  );

  it("makes the next session check ask the server again", async () => {
    const queryClient = renderForm();
    await currentSession(queryClient);
    const updated = signedInAs("ada@example.com", "Ada", true, {
      preferences: { ...DEFAULT_PREFERENCES, timeFormat: "12h" },
    });
    getSession.mockResolvedValue(updated);

    await pickSelectOption("Time format", "6:30 pm");

    await waitFor(async () => {
      expect(await currentSession(queryClient)).toEqual(updated);
    });
  });

  it("disables all three while saving", async () => {
    updateUser.mockImplementation(neverSettles as never);
    renderForm();

    await pickSelectOption("Time format", "6:30 pm");

    await waitFor(async () => {
      const selects = await Promise.all(NAMES.map(select));
      expect(selects.map(isDisabled)).toEqual([true, true, true]);
    });
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it.each([
    {
      name: "the server's reason",
      answer: refusesWith({ message: "Not allowed", status: 400 }),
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
    "shows $name on failure and goes back to the saved choice",
    async ({ answer, message }) => {
      updateUser.mockImplementation(answer);
      renderForm();

      await pickSelectOption("Date format", "12/31/2027");

      expect((await screen.findByRole("alert")).textContent).toBe(message);
      await waitFor(async () => {
        expect(await selectedOption("Date format")).toBe("31/12/2027");
        expect(isDisabled(await select("Date format"))).toBe(false);
      });
      expect(toastSuccess).not.toHaveBeenCalled();
    }
  );

  it("clears the old error once a choice is saved", async () => {
    updateUser.mockImplementationOnce(refusesWith({ message: "Not allowed" }));
    renderForm();
    await pickSelectOption("Date format", "12/31/2027");
    await screen.findByRole("alert");

    await pickSelectOption("Date format", "12/31/2027");

    await waitFor(() => {
      expect(toastSuccess).toHaveBeenCalledOnce();
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
