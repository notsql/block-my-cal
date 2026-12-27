import { screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { api, refusal, resetApi } from "../../../../../../api-fake";
import { studentNumber } from "../../../../../../components/booking/form-fixture";
import {
  CLOSES,
  clearClosingDate,
  closingTime,
  typeClosingTime,
} from "../../../../../../components/event-settings/deadline-queries";
import { EVENT, facts, pickDay, queryFacts, SETTINGS } from "./facts";
import {
  button,
  clickAway,
  EDIT_NAME,
  EVENT_ID,
  expectNothingSent,
  field,
  openForm,
  press,
  sentSettings,
  type,
  view,
  waitForClosedEditor,
  waitForFocus,
} from "./form-page";

vi.mock("sonner", () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));

vi.mock(
  "@/utils/orpc",
  async () => (await import("../../../../../../api-fake")).apiFake
);

const EDIT = "Edit deadline";
const CHANGED_NAME = "Robotics Society Interviews";

const open = async (event: Parameters<typeof openForm>[1] = {}) =>
  await openForm([view(studentNumber())], { ...EVENT, ...event });

describe("when choices close, on the Form tab", () => {
  beforeEach(() => {
    resetApi();
  });

  it.each(["immediate", "bulk"] as const)(
    "is the only one of the event's details listed, in %s mode",
    async (mode) => {
      await open({ mode });

      expect(facts()).toEqual(["Choices close 20/01/2027 18:00"]);
      button(EDIT);
    }
  );

  it("leaves no list behind when bookings never close", async () => {
    await open({ bulkDeadline: null });

    expect(queryFacts()).toBeNull();
    expect(screen.queryByRole("button", { name: EDIT })).toBeNull();
  });

  it("saves a new day and any minute, and no other change", async () => {
    await open();
    press(EDIT);
    await pickDay(CLOSES, 21);
    typeClosingTime("23:59");
    expectNothingSent();

    clickAway();

    await waitForClosedEditor();
    await waitFor(() => {
      expect(facts()).toEqual(["Choices close 21/01/2027 23:59"]);
    });
    expect(sentSettings()).toEqual([
      { ...SETTINGS, bulkDeadline: "2027-01-21T23:59", eventId: EVENT_ID },
    ]);
  });

  it("can be cleared, and is then gone", async () => {
    await open();
    press(EDIT);

    await clearClosingDate();
    clickAway();

    await waitForClosedEditor();
    expect(sentSettings()).toEqual([
      { ...SETTINGS, bulkDeadline: null, eventId: EVENT_ID },
    ]);
    await waitFor(() => {
      expect(queryFacts()).toBeNull();
    });
  });

  it("stays open with the time typed when a save fails", async () => {
    await open();
    press(EDIT);
    typeClosingTime("09:30");
    api("event.update").mockRejectedValueOnce(
      refusal("NOT_FOUND", "[event] Event not found")
    );

    clickAway();

    await screen.findByText("Event not found");
    expect(closingTime().value).toBe("09:30");
  });

  it("is kept when the event's name is changed next", async () => {
    await open();
    press(EDIT);
    typeClosingTime("09:30");

    press(EDIT_NAME);
    await waitForFocus(() => field("Event name"));
    type("Event name", CHANGED_NAME);
    clickAway();

    await screen.findByRole("heading", { level: 3, name: CHANGED_NAME });
    expect(sentSettings().at(-1)).toEqual({
      ...SETTINGS,
      bulkDeadline: "2027-01-20T09:30",
      eventId: EVENT_ID,
      name: CHANGED_NAME,
    });
  });
});
