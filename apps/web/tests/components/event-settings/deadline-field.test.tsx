import { screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DeadlineField } from "@/components/event-settings/deadline-field";
import { useAppForm } from "@/components/form/use-app-form";

import { click } from "../../click";
import { renderWithPreferences } from "../../render-with-preferences";
import { closeWithEscape, dayIn, waitForNoCalendar } from "./date-queries";
import { CLOSES, closingDate, closingTime } from "./deadline-queries";

const DeadlineForm = ({ deadline }: { deadline: string | null }) => {
  const form = useAppForm({ defaultValues: { bulkDeadline: deadline } });

  return (
    <form.AppField name="bulkDeadline">{() => <DeadlineField />}</form.AppField>
  );
};

const openCalendar = async (deadline: string | null): Promise<HTMLElement> => {
  renderWithPreferences(<DeadlineForm deadline={deadline} />, {});
  click(await screen.findByRole("button", { name: CLOSES }));
  const calendar = await screen.findByRole("grid");
  // Focus moves into the calendar as it opens, so where it is later is where closing put it.
  await waitFor(() => {
    expect(screen.getByRole("dialog").contains(document.activeElement)).toBe(
      true
    );
  });

  return calendar;
};

describe("DeadlineField", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2027, 0, 4, 9, 0));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    { was: "no date", deadline: null, time: "18:00" },
    { was: "another date", deadline: "2027-01-20T14:30", time: "14:30" },
  ])(
    "closes the calendar and moves focus to the time when a day replaces $was",
    async ({ deadline, time }) => {
      const calendar = await openCalendar(deadline);

      click(dayIn(calendar, 15));

      await waitForNoCalendar();
      await waitFor(() => {
        expect(document.activeElement).toBe(closingTime());
      });
      expect(closingTime().disabled).toBe(false);
      expect(closingTime().value).toBe(time);
      expect(closingDate().textContent).toBe("15/01/2027");
    }
  );

  it("returns focus to the date button when the calendar closes without a pick", async () => {
    // Picked once already, so an earlier pick must not send a later Escape to the time.
    click(dayIn(await openCalendar(null), 15));
    await waitForNoCalendar();
    click(closingDate());
    await screen.findByRole("grid");

    await closeWithEscape();

    await waitFor(() => {
      expect(document.activeElement).toBe(closingDate());
    });
    expect(closingDate().textContent).toBe("15/01/2027");
  });
});
