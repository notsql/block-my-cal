import { fireEvent, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { WhenPicker } from "@/routes/_auth/events/$eventId/-components/schedule/when-picker";

import { renderWithPreferences } from "../../../../../../render-with-preferences";
import { eventFixture } from "../event-fixture";
import { meetingFixture } from "./meeting-fixture";

const { times } = vi.hoisted(() => ({ times: vi.fn() }));

vi.mock("@/utils/orpc", () => ({
  orpc: {
    meetingEdit: {
      times: {
        queryOptions: ({ input }: { input: unknown }) => ({
          queryKey: ["meetingEdit", "times", input],
          queryFn: () => times(input),
        }),
      },
    },
  },
}));

// 10:00 and 14:00 on 09/01/2027 in Singapore.
const TEN = new Date("2027-01-09T02:00:00Z");
const TWO = new Date("2027-01-09T06:00:00Z");

const onPick = vi.fn();

const picker = (startWithTimes: boolean) => (
  <WhenPicker
    event={eventFixture()}
    meeting={meetingFixture()}
    onPick={onPick}
    startWithTimes={startWithTimes}
    suggested={[TWO]}
  />
);

beforeEach(() => {
  onPick.mockReset();
  times.mockReset().mockResolvedValue([TEN, TWO]);
});

describe("WhenPicker in the person's own format", () => {
  it("still knows which 12-hour times are free and which the guest picked", async () => {
    renderWithPreferences(picker(true), {
      dateFormat: "mdy",
      timeFormat: "12h",
    });

    await screen.findByText("Sat 01/09");
    expect(screen.getByRole("button", { name: "10:00 am" })).toHaveProperty(
      "disabled",
      false
    );
    expect(screen.getByRole("button", { name: "10:30 am" })).toHaveProperty(
      "disabled",
      true
    );
    fireEvent.click(
      screen.getByRole("button", { name: "2:00 pm, guest's pick" })
    );

    expect(onPick).toHaveBeenCalledExactlyOnceWith(TWO);
  });

  // January 2027 starts on a Friday.
  it.each([
    { weekStart: "monday", first: "28" },
    { weekStart: "sunday", first: "27" },
  ] as const)(
    "starts the calendar's weeks on $weekStart",
    async ({ first, weekStart }) => {
      renderWithPreferences(picker(false), { weekStart });

      const [cell] = within(await screen.findByRole("grid")).getAllByRole(
        "gridcell"
      );

      expect(cell?.textContent).toBe(first);
    }
  );
});
