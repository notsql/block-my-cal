import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SettingsForm } from "@/routes/_auth/events/$eventId/settings/-components/settings-form";

import { api, resetApi } from "../../../../../../api-fake";
import {
  lateChanges,
  queryLateChanges,
} from "../../../../../../components/event-settings/deadline-queries";
import { renderWithRouter } from "../../../../../../render-with-router";
import { isDisabled } from "../../../../../../settings-fixtures";
import { eventFixture } from "../../-components/event-fixture";

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../../../../../api-fake")).apiFake
);

const VERIFY_FIRST =
  "Turn on Verify emails first, so only the guest can change it.";
const DEADLINE = new Date("2027-01-08T10:00:00Z");

const allowChanges = () =>
  screen.getByRole("switch", { name: "Let guests change their booking" });

const isOn = () => allowChanges().getAttribute("aria-checked") === "true";

const openBooking = async (overrides: Parameters<typeof eventFixture>[0]) => {
  renderWithRouter(
    <SettingsForm event={eventFixture(overrides)} page="booking" />
  );
  await screen.findByRole("button", { name: "Save changes" });
};

const save = async () => {
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  await waitFor(() => {
    expect(api("event.update")).toHaveBeenCalled();
  });

  return api("event.update").mock.lastCall?.[0];
};

const editSomethingElse = () => {
  fireEvent.change(screen.getByLabelText("Teams a guest can pick"), {
    target: { value: "2" },
  });
};

describe("whether guests can change their booking", () => {
  beforeEach(() => {
    resetApi();
  });

  it.each<[string, Parameters<typeof eventFixture>[0]]>([
    ["verifies emails", { verifyEmail: true }],
    ["has an allowed list", { allowedEmails: ["@example.com"] }],
    ["is invite-only", { access: "invite_only" }],
  ])("can be switched off when the event %s", async (_case, event) => {
    await openBooking(event);
    expect(isOn()).toBe(true);
    expect(isDisabled(allowChanges())).toBe(false);
    expect(screen.queryByText(VERIFY_FIRST)).toBeNull();

    fireEvent.click(allowChanges());

    expect(await save()).toMatchObject({ allowChanges: false });
  });

  it("can be switched back on", async () => {
    await openBooking({ allowChanges: false, verifyEmail: true });
    expect(isOn()).toBe(false);

    fireEvent.click(allowChanges());

    expect(await save()).toMatchObject({ allowChanges: true });
  });

  it("is off and out of reach while nobody's email is verified, keeping what is stored", async () => {
    await openBooking({ allowChanges: true, verifyEmail: false });

    expect(isOn()).toBe(false);
    expect(isDisabled(allowChanges())).toBe(true);
    screen.getByText(VERIFY_FIRST);
    editSomethingElse();

    expect(await save()).toMatchObject({ allowChanges: true, maxTeams: 2 });
  });

  it.each([
    [
      "Verify emails is switched on",
      () => {
        fireEvent.click(screen.getByRole("switch", { name: "Verify emails" }));
      },
    ],
    [
      "the allowed list is used",
      () => {
        fireEvent.change(
          screen.getByRole("textbox", { name: "Allowed emails" }),
          { target: { value: "@example.com" } }
        );
      },
    ],
  ])("comes back as stored once %s", async (_case, verify) => {
    await openBooking({ allowChanges: true, verifyEmail: false });
    expect(isOn()).toBe(false);

    verify();

    await waitFor(() => {
      expect(isOn()).toBe(true);
    });
    expect(isDisabled(allowChanges())).toBe(false);
    expect(screen.queryByText(VERIFY_FIRST)).toBeNull();
  });

  describe("and late changes", () => {
    it("are offered only while guests can change bookings", async () => {
      await openBooking({
        allowLateChanges: true,
        bulkDeadline: DEADLINE,
        verifyEmail: true,
      });
      expect(lateChanges().getAttribute("aria-checked")).toBe("true");

      fireEvent.click(allowChanges());

      await waitFor(() => {
        expect(queryLateChanges()).toBeNull();
      });
      expect(await save()).toMatchObject({
        allowChanges: false,
        allowLateChanges: true,
      });
    });

    it("are not offered, and kept as stored, while emails are not verified", async () => {
      await openBooking({
        allowLateChanges: true,
        bulkDeadline: DEADLINE,
        verifyEmail: false,
      });
      expect(queryLateChanges()).toBeNull();
      editSomethingElse();

      expect(await save()).toMatchObject({
        allowChanges: true,
        allowLateChanges: true,
      });
    });
  });
});
