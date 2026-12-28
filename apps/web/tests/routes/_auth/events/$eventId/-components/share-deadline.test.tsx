import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api, refusal, resetApi } from "../../../../../api-fake";
import { click } from "../../../../../click";
import {
  clearClosingDate,
  closingDate,
  closingTime,
  typeClosingTime,
} from "../../../../../components/event-settings/deadline-queries";
import { isDisabled } from "../../../../../is-disabled";
import {
  AFTER_CLOSING,
  BEFORE_CLOSING,
  button,
  CHANGE_DATE,
  CLOSES_AT,
  findView,
  openClosingDate,
  pressSave,
  renderShare,
  SET_DATE,
  saves,
  sent,
} from "./share-page";

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));

// The viewer's own zone, which is not the event's unless a test says so.
const { viewer } = vi.hoisted(() => ({
  viewer: { timeZone: "America/New_York" },
}));

vi.mock("@/lib/local-time-zone", () => ({
  localTimeZone: () => viewer.timeZone,
}));

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../../../../api-fake")).apiFake
);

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

describe("when bookings close, in Share", () => {
  beforeEach(() => {
    viewer.timeZone = "America/New_York";
    resetApi();
    vi.mocked(toast.success).mockReset();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(BEFORE_CLOSING);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("says when bookings close, in the organiser's own format", async () => {
    const usual = await renderShare();

    screen.getByText(CLOSES_AT);
    screen.getByText("Guests can book now.");
    expect(button(CHANGE_DATE).textContent).toBe("Change");
    usual.unmount();

    await renderShare({}, { dateFormat: "mdy", timeFormat: "12h" });

    screen.getByText("Closes 01/20/2027, 6:00 pm (Singapore Standard Time)");
  });

  it("leaves the time zone out for somebody already in it", async () => {
    viewer.timeZone = "Asia/Singapore";
    await renderShare();

    screen.getByText("Closes 20/01/2027, 18:00");
  });

  it("tells organisers of an open event that its closing date has passed", async () => {
    vi.setSystemTime(AFTER_CLOSING);
    const organiser = await renderShare();

    screen.getByText("Closed 20/01/2027, 18:00 (Singapore Standard Time)");
    screen.getByText(
      "The closing date has passed. Change it to take bookings again."
    );
    expect(screen.queryByText("Guests can book now.")).toBeNull();
    organiser.unmount();

    await renderShare({ role: "host" });

    screen.getByText("Guests can book now.");
  });

  it("saves a new date and time, then shows it on the overview", async () => {
    const { saved } = await renderShare();
    const view = await openClosingDate();
    await waitFor(() => {
      expect(view.contains(document.activeElement)).toBe(true);
    });
    expect(closingDate().textContent).toBe("20/01/2027");
    expect(closingTime().value).toBe("18:00");
    expect(isDisabled(button("Save"))).toBe(true);

    await pickDay(21);
    typeClosingTime("23:59");
    expect(saves()).toEqual([]);
    await pressSave();

    const overview = await findView("Share");
    await within(overview).findByText(
      "Closes 21/01/2027, 23:59 (Singapore Standard Time)"
    );
    await saved(1);
    expect(saves()).toEqual([sent({ bulkDeadline: "2027-01-21T23:59" })]);
    expect(toast.success).toHaveBeenCalledExactlyOnceWith("Changes saved");
    await waitFor(() => {
      expect(document.activeElement).toBe(button(CHANGE_DATE));
    });
  });

  it("offers to set a date once there is none", async () => {
    const { saved } = await renderShare();
    await openClosingDate();

    await clearClosingDate();
    await pressSave();

    const overview = await findView("Share");
    await within(overview).findByText("No closing date");
    await saved(1);
    expect(saves()).toEqual([sent({ bulkDeadline: null })]);
    expect(button(SET_DATE).textContent).toBe("Set");
  });

  it.each(["Back", "Cancel"])(
    "drops unsaved edits on %s, returning focus to the button that opened the view",
    async (leave) => {
      await renderShare();
      await openClosingDate();
      typeClosingTime("09:30");

      click(button(leave));

      const overview = await findView("Share");
      within(overview).getByText(CLOSES_AT);
      await waitFor(() => {
        expect(document.activeElement).toBe(button(CHANGE_DATE));
      });
      await openClosingDate();
      expect(closingTime().value).toBe("18:00");
      expect(saves()).toEqual([]);
    }
  );

  it("refuses a time that has been emptied", async () => {
    await renderShare();
    const view = await openClosingDate();

    typeClosingTime("");
    await pressSave();

    await within(view).findByText("Choose a date and time");
    expect(saves()).toEqual([]);
  });

  it("says why a save failed in the view, keeping what was typed", async () => {
    await renderShare();
    await openClosingDate();
    api("event.update").mockRejectedValueOnce(
      refusal("NOT_FOUND", "[event] Event not found")
    );

    typeClosingTime("09:30");
    await pressSave();

    const view = await findView("Closing date");
    await within(view).findByText("Event not found");
    expect(closingTime().value).toBe("09:30");
    expect(isDisabled(button("Save"))).toBe(false);
  });
});
