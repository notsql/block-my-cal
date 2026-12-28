import { fireEvent, screen, waitFor, within } from "@testing-library/react";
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
const NOTHING = /^Nothing/u;
const TIMES_ONLY = /^Times only/u;
const TIMES_AND_ANSWERS = /^Times and answers/u;
const CHOICES = [NOTHING, TIMES_ONLY, TIMES_AND_ANSWERS];
const DEADLINE = new Date("2027-01-08T10:00:00Z");

const choice = (name: RegExp) => screen.getByRole("radio", { name });

const pick = (name: RegExp) => {
  fireEvent.click(choice(name));
};

const picked = () =>
  CHOICES.filter(
    (name) => choice(name).getAttribute("aria-checked") === "true"
  );

const areDisabled = () => CHOICES.map((name) => isDisabled(choice(name)));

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

describe("what guests can change", () => {
  beforeEach(() => {
    resetApi();
  });

  it("is one choice of three, in order, with no switch beside it", async () => {
    await openBooking({ verifyEmail: true });

    const group = screen.getByRole("group", {
      name: "What guests can change",
    });
    expect(within(group).getAllByRole("radio")).toEqual(CHOICES.map(choice));
    expect(picked()).toEqual([TIMES_AND_ANSWERS]);
    expect(
      screen.queryByRole("switch", { name: "Let guests change their booking" })
    ).toBeNull();
  });

  it.each<[string, Parameters<typeof eventFixture>[0]]>([
    ["verifies emails", { verifyEmail: true }],
    ["has an allowed list", { allowedEmails: ["@example.com"] }],
    ["is invite-only", { access: "invite_only" }],
  ])("can be nothing when the event %s", async (_case, event) => {
    await openBooking(event);
    expect(areDisabled()).toEqual([false, false, false]);
    expect(screen.queryByText(VERIFY_FIRST)).toBeNull();

    pick(NOTHING);

    expect(await save()).toMatchObject({
      changeScope: "nothing",
    });
  });

  it("can go from nothing to times only", async () => {
    await openBooking({
      changeScope: "nothing",
      verifyEmail: true,
    });
    expect(picked()).toEqual([NOTHING]);

    pick(TIMES_ONLY);

    expect(await save()).toMatchObject({
      changeScope: "times_only",
    });
  });

  it("is times and answers when the released server does not say", async () => {
    await openBooking({ changeScope: undefined, verifyEmail: true });

    expect(picked()).toEqual([TIMES_AND_ANSWERS]);
  });

  it("is nothing and out of reach while nobody's email is verified, keeping what is stored", async () => {
    await openBooking({ changeScope: "times_only", verifyEmail: false });

    expect(picked()).toEqual([NOTHING]);
    expect(areDisabled()).toEqual([true, true, true]);
    screen.getByText(VERIFY_FIRST);
    editSomethingElse();

    expect(await save()).toMatchObject({
      changeScope: "times_only",
      maxTeams: 2,
    });
  });

  it("comes back as stored once emails are verified", async () => {
    await openBooking({ changeScope: "times_only", verifyEmail: false });
    expect(picked()).toEqual([NOTHING]);

    fireEvent.click(screen.getByRole("switch", { name: "Verify emails" }));

    await waitFor(() => {
      expect(picked()).toEqual([TIMES_ONLY]);
    });
    expect(areDisabled()).toEqual([false, false, false]);
    expect(screen.queryByText(VERIFY_FIRST)).toBeNull();
  });

  describe("and late changes", () => {
    it("are offered only while guests can change something", async () => {
      await openBooking({
        allowLateChanges: true,
        bulkDeadline: DEADLINE,
        changeScope: "times_only",
        verifyEmail: true,
      });
      expect(lateChanges().getAttribute("aria-checked")).toBe("true");

      pick(NOTHING);

      await waitFor(() => {
        expect(queryLateChanges()).toBeNull();
      });
      expect(await save()).toMatchObject({
        allowLateChanges: true,
        changeScope: "nothing",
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
        allowLateChanges: true,
      });
    });
  });
});
