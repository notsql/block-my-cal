import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { resetApi } from "../../../../../../api-fake";
import { click } from "../../../../../../click";
import { openClock } from "../../../../../../clock-combobox";
import { studentNumber } from "../../../../../../components/booking/form-fixture";
import {
  CLEAR,
  clearClosingDate,
  queryLateChanges,
} from "../../../../../../components/event-settings/deadline-queries";
import {
  EVENT,
  facts,
  firstControl,
  pickDay,
  pickFormat,
  pickTime,
  SETTINGS,
  SHOWN,
  waitForFacts,
} from "./facts";
import {
  button,
  clickAway,
  EVENT_ID,
  editor,
  expectNothingSent,
  openForm,
  press,
  sentSettings,
  settle,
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

const MINUTES = "Minutes per interview";

const openFact = async (
  edit: string,
  event: Parameters<typeof openForm>[1] = {}
) => {
  await openForm([view(studentNumber())], { ...EVENT, ...event });
  press(edit);
};

const noEndDate = () => screen.getByRole("checkbox", { name: "No end date" });

const pressEscape = (target: Element) =>
  fireEvent.keyDown(target, { code: "Escape", key: "Escape" });

// Clicks away, and checks the one save that follows.
const expectSaved = async (changed: object) => {
  clickAway();
  await waitForClosedEditor();
  expect(sentSettings()).toEqual([
    { ...SETTINGS, ...changed, eventId: EVENT_ID },
  ]);
};

describe("the fields of the event's facts on the Form tab", () => {
  beforeEach(() => {
    resetApi();
  });

  it.each([
    ["Edit dates", "grid", async () => press("Dates")],
    ["Edit deadline", "grid", async () => press("Bookings close on")],
    [
      "Edit deadline",
      "listbox",
      async () => click(screen.getByRole("combobox", { name: "Time" })),
    ],
    [
      "Edit time zone",
      "listbox",
      async () => {
        await openClock("Time zone");
      },
    ],
  ] as const)(
    "closes only the popup on Escape in it (%s, %s)",
    async (edit, popup, open) => {
      await openFact(edit);
      await open();
      await screen.findByRole(popup);
      await settle();

      pressEscape(document.activeElement ?? document.body);

      await waitFor(() => {
        expect(screen.queryByRole(popup)).toBeNull();
      });
      await settle();
      editor();
      expectNothingSent();

      pressEscape(firstControl());
      await waitForClosedEditor();
      await waitForFocus(() => button(edit));
      expect(facts()).toEqual(SHOWN);
      expectNothingSent();
    }
  );

  it("changes the start of the dates", async () => {
    await openFact("Edit dates");

    await pickDay("Dates", 5);

    await expectSaved({ startsOn: "2027-01-05" });
    await waitForFacts(SHOWN.with(0, "05/01/2027\u2009–\u200923/01/2027"));
  });

  it("can leave the end of the dates open", async () => {
    await openFact("Edit dates");

    click(noEndDate());
    await settle();
    expectNothingSent();

    await expectSaved({ endsOn: null });
    await waitForFacts(SHOWN.with(0, "From 09/01/2027"));
  });

  it("asks for an end once the dates are to have one", async () => {
    await openFact("Edit dates", { endsOn: null });

    click(noEndDate());
    clickAway();

    await screen.findByText("Choose an end date");
    await settle();
    editor();
    expectNothingSent();

    await pickDay("Dates", 15);
    await expectSaved({ endsOn: "2027-01-15" });
  });

  describe.each(["immediate", "bulk"] as const)(
    "the deadline in %s mode",
    (mode) => {
      it("changes its time", async () => {
        await openFact("Edit deadline", { mode });

        await pickTime("09:30");
        expectNothingSent();

        await expectSaved({ bulkDeadline: "2027-01-20T09:30", mode });
        await waitForFacts(SHOWN.with(4, "Choices close 20/01/2027 09:30"));
      });

      it("can be cleared, and is then gone", async () => {
        await openFact("Edit deadline", { mode });
        button(CLEAR);

        await clearClosingDate();
        await settle();
        editor();
        expectNothingSent();

        await expectSaved({ bulkDeadline: null, mode });
        await waitForFacts(SHOWN.slice(0, 4));
        expect(
          screen.queryByRole("button", { name: "Edit deadline" })
        ).toBeNull();
      });

      it("is all that changes, with nothing offered about late changes", async () => {
        await openFact("Edit deadline", { allowLateChanges: true, mode });
        button(CLEAR);
        expect(queryLateChanges()).toBeNull();

        await pickTime("09:30");

        await expectSaved({
          allowLateChanges: true,
          bulkDeadline: "2027-01-20T09:30",
          mode,
        });
      });
    }
  );

  it.each([
    ["50", 50],
    // To the nearest 5 minutes, as on the settings screen.
    ["48", 50],
  ])("takes any other length (%s)", async (typed, slotMinutes) => {
    await openFact("Edit meeting length");
    press("Other");
    fireEvent.change(screen.getByRole("spinbutton", { name: MINUTES }), {
      target: { value: typed },
    });
    await settle();
    expectNothingSent();

    await expectSaved({ slotMinutes });
    await waitForFacts(SHOWN.with(1, `${slotMinutes} minutes`));
  });

  it("needs no room once every meeting is online", async () => {
    await openFact("Edit format");

    await pickFormat("Online");

    await expectSaved({ format: "online", requireRoom: false });
    await waitForFacts(SHOWN.with(2, "Online"));
  });
});
