import type { EventSettings } from "@bmc/models/event";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ShareDialog } from "@/routes/_auth/events/$eventId/-components/share-dialog";

import { api, refusal, resetApi } from "../../../../../api-fake";
import {
  CLOSES,
  closingDate,
  closingTime,
  typeClosingTime,
} from "../../../../../components/event-settings/deadline-queries";
import { renderWithRouter } from "../../../../../render-with-router";
import { eventFixture } from "./event-fixture";

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../../../../api-fake")).apiFake
);

// No setting is at its default, so one that is dropped or reset shows in what is saved.
const SETTINGS: EventSettings = {
  access: "open",
  allowChanges: false,
  allowLateChanges: true,
  allowedEmails: ["@example.com"],
  autoReassign: true,
  // In the event's own time zone.
  bulkDeadline: "2027-01-20T18:00",
  endTime: "17:00",
  endsOn: "2027-01-23",
  format: "hybrid",
  groupCap: 3,
  hostsPerTeam: 2,
  maxTeams: 2,
  mode: "bulk",
  name: "Robotics Society Recruitment",
  requireRoom: true,
  slotMinutes: 45,
  startTime: "09:00",
  startsOn: "2027-01-09",
  thankYouMessage: "See you there.",
  timeZone: "Asia/Singapore",
  verifyEmail: true,
};

const EVENT = eventFixture({
  ...SETTINGS,
  bulkDeadline: new Date("2027-01-20T10:00:00Z"),
  status: "open",
});

const openShare = async (event = EVENT) => {
  api("event.update").mockResolvedValue(event);
  renderWithRouter(<ShareDialog event={event} />);
  fireEvent.click(await screen.findByRole("button", { name: "Share" }));

  return await screen.findByRole("dialog", { name: "Share" });
};

const querySave = () => screen.queryByRole("button", { name: "Save" });

const pressSave = async () => {
  fireEvent.click(await screen.findByRole("button", { name: "Save" }));
};

const pickDay = async (day: number) => {
  fireEvent.click(closingDate());
  const calendar = await screen.findByRole("grid");
  const cell = within(calendar)
    .getAllByRole("button")
    .find(({ textContent }) => textContent === String(day));

  fireEvent.click(cell as HTMLElement);
  await waitFor(() => {
    expect(screen.queryByRole("grid")).toBeNull();
  });
};

// Said in the dialog or in a toast.
const hasSaid = (text: string): boolean =>
  screen.queryByText(text) !== null ||
  vi.mocked(toast.error).mock.calls.some(([said]) => said === text);

describe("when bookings close, in Share", () => {
  beforeEach(() => {
    resetApi();
    vi.mocked(toast.error).mockReset();
  });

  it("shows the date and time, with Save only once they are changed", async () => {
    const dialog = await openShare();

    within(dialog).getByRole("button", { name: CLOSES });
    expect(closingDate().textContent).toBe("20/01/2027");
    expect(closingTime().value).toBe("18:00");
    expect(querySave()).toBeNull();

    typeClosingTime("09:30");

    await screen.findByRole("button", { name: "Save" });
    expect(api("event.update")).not.toHaveBeenCalled();
  });

  it("saves the new date and time, and every other setting as it is", async () => {
    await openShare();

    await pickDay(21);
    typeClosingTime("23:59");
    await pressSave();

    await waitFor(() => {
      expect(api("event.update")).toHaveBeenCalled();
    });
    expect(api("event.update").mock.calls).toEqual([
      [{ ...SETTINGS, bulkDeadline: "2027-01-21T23:59", eventId: EVENT.id }],
    ]);
  });

  it("refuses a time that has been emptied", async () => {
    await openShare();

    typeClosingTime("");
    await pressSave();

    await screen.findByText("Choose a date and time");
    expect(api("event.update")).not.toHaveBeenCalled();
  });

  it("says why a save failed, keeping what was typed", async () => {
    await openShare();
    api("event.update").mockRejectedValueOnce(
      refusal("NOT_FOUND", "[event] Event not found")
    );

    typeClosingTime("09:30");
    await pressSave();

    await waitFor(() => {
      expect(hasSaid("Event not found")).toBe(true);
    });
    expect(closingTime().value).toBe("09:30");
    expect(querySave()).not.toBeNull();
  });

  it("is only for organisers", async () => {
    const dialog = await openShare({ ...EVENT, role: "host" });

    within(dialog).getByRole("button", { name: "Copy link" });
    expect(within(dialog).queryByRole("button", { name: CLOSES })).toBeNull();
  });
});
