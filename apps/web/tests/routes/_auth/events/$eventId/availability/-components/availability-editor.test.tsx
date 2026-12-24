import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AvailabilityEditor } from "@/routes/_auth/events/$eventId/availability/-components/availability-editor";

import { renderWithPreferences } from "../../../../../../render-with-preferences";
import { renderWithRouter } from "../../../../../../render-with-router";
import { stubPhone } from "../../../../../../stub-phone";
import {
  fakeSidewaysScroll,
  slidePages,
  swipeCell,
} from "../../../../../../swipe";
import { eventFixture } from "../../-components/event-fixture";

const { calls } = vi.hoisted(() => ({
  calls: { list: vi.fn(), set: vi.fn() },
}));

vi.mock("@/utils/orpc", () => ({
  orpc: {
    availabilityBlock: {
      list: {
        key: () => ["availabilityBlock", "list"],
        queryOptions: ({ input }: { input: unknown }) => ({
          queryKey: ["availabilityBlock", "list", input],
          queryFn: () => calls.list(input),
        }),
      },
      set: {
        mutationOptions: (options: object) => ({
          ...options,
          mutationFn: calls.set,
        }),
      },
    },
    event: { dashboard: { key: () => ["event", "dashboard"] } },
  },
}));

const event = eventFixture();
const MEMBER_ID = "mbr_01jh0000000000000000000001";

// Asia/Singapore runs 8 hours ahead of UTC all year.
const at = (time: string) => new Date(`2027-01-09T${time}:00+08:00`);

const renderEditor = (role: "host" | "organiser" = "organiser") =>
  renderWithRouter(
    <AvailabilityEditor
      event={eventFixture({ role })}
      label="Your availability"
      owner={{ memberId: MEMBER_ID }}
    />
  );

const headings = () =>
  screen.getAllByRole("columnheader").map((heading) => heading.textContent);

const dayButtons = () =>
  within(screen.getByRole("group", { name: "Days" })).getAllByRole("button");
const currentDays = () =>
  dayButtons().map((button) => button.getAttribute("aria-current"));

const FIRST_TWO = ["true", "true", null, null, null, null, null];
const LAST_TWO = [null, null, null, null, null, "true", "true"];
const LEFT = -120;
const RIGHT = 120;
const TEN_O_CLOCK = /, 10:00 to 10:30$/u;

const dayRow = () => screen.getByRole("group", { name: "Days" });
const slideToNextWeek = () => {
  slidePages(dayRow(), 1);
};
const slideToPreviousWeek = () => {
  slidePages(dayRow(), -1);
};
const swipeGrid = (x: number) => {
  const [cell] = screen.getAllByRole("button", { name: TEN_O_CLOCK });

  if (cell === undefined) {
    throw new Error("No cell to swipe");
  }

  swipeCell(cell, x);
};

describe("AvailabilityEditor", () => {
  beforeEach(() => {
    calls.list
      .mockReset()
      .mockResolvedValue([
        { id: "blk_1", startsAt: at("09:00"), endsAt: at("10:00") },
      ]);
    calls.set.mockReset().mockResolvedValue([]);
  });

  it("saves the time marked free alongside what was saved", async () => {
    renderEditor();

    const save = await screen.findByRole("button", {
      name: "Save availability",
    });
    expect(save.hasAttribute("disabled")).toBe(true);

    fireEvent.click(
      await screen.findByRole("button", { name: "Sat 09/01, 10:00 to 10:30" })
    );
    fireEvent.click(save);

    await waitFor(() => {
      expect(calls.set).toHaveBeenCalled();
    });
    expect(calls.set.mock.calls[0]?.[0]).toEqual({
      eventId: event.id,
      owner: { memberId: MEMBER_ID },
      blocks: [{ startsAt: at("09:00"), endsAt: at("10:30") }],
    });
  });

  it("puts unsaved changes back when discarded", async () => {
    renderEditor();

    const free = await screen.findByRole("button", {
      name: "Sat 09/01, 09:00 to 09:30",
    });
    await waitFor(() => {
      expect(free.getAttribute("aria-pressed")).toBe("true");
    });
    fireEvent.click(free);
    expect(free.getAttribute("aria-pressed")).toBe("false");

    fireEvent.click(screen.getByRole("button", { name: "Discard changes" }));
    expect(free.getAttribute("aria-pressed")).toBe("true");
  });

  it("pages through the event's days", async () => {
    renderEditor();

    await screen.findByRole("columnheader", { name: "Sat 09/01" });
    fireEvent.click(screen.getByRole("button", { name: "Next days" }));

    await screen.findByRole("columnheader", { name: "Sat 16/01" });
    fireEvent.click(screen.getByRole("button", { name: "Next days" }));

    await screen.findByRole("columnheader", { name: "Sat 23/01" });
    expect(
      screen.getByRole("button", { name: "Next days" }).hasAttribute("disabled")
    ).toBe(true);
  });

  it("shows every hour of the day when asked", async () => {
    renderEditor();

    await screen.findByRole("rowheader", { name: "08:00" });
    expect(screen.queryByRole("rowheader", { name: "06:00" })).toBeNull();

    fireEvent.click(screen.getByRole("switch", { name: "Show all hours" }));
    await screen.findByRole("rowheader", { name: "06:00" });
  });

  it.each(["host", "organiser"] as const)(
    "shows only your own availability to an %s",
    async (role) => {
      renderEditor(role);

      await screen.findByRole("table", { name: "Your availability" });
      expect(
        screen.queryByRole("combobox", { name: "Whose availability" })
      ).toBeNull();
    }
  );

  it("saves a room's availability to that room", async () => {
    const roomId = "room_01jh0000000000000000000001";
    renderWithRouter(
      <AvailabilityEditor
        event={eventFixture()}
        label="Availability for Lab 2"
        owner={{ roomId }}
      />
    );

    await screen.findByRole("table", { name: "Availability for Lab 2" });
    fireEvent.click(
      await screen.findByRole("button", { name: "Sat 09/01, 10:00 to 10:30" })
    );
    fireEvent.click(screen.getByRole("button", { name: "Save availability" }));

    await waitFor(() => {
      expect(calls.set.mock.calls[0]?.[0]).toMatchObject({
        owner: { roomId },
      });
    });
  });

  it("writes days and times the way the person chose, and saves the same moments", async () => {
    renderWithPreferences(
      <AvailabilityEditor
        event={event}
        label="Your availability"
        owner={{ memberId: MEMBER_ID }}
      />,
      { dateFormat: "ymd", timeFormat: "12h" }
    );

    await screen.findByRole("columnheader", { name: "Sat 01-09" });
    screen.getByRole("rowheader", { name: "8:00 am" });
    fireEvent.click(
      await screen.findByRole("button", {
        name: "Sat 01-09, 10:00 am to 10:30 am",
      })
    );
    fireEvent.click(screen.getByRole("button", { name: "Save availability" }));

    await waitFor(() => {
      expect(calls.set.mock.calls[0]?.[0]).toMatchObject({
        blocks: [{ startsAt: at("09:00"), endsAt: at("10:30") }],
      });
    });
  });

  describe("on a phone", () => {
    let layout: ReturnType<typeof fakeSidewaysScroll>;

    beforeEach(() => {
      stubPhone();
      layout = fakeSidewaysScroll(390);
    });

    afterEach(() => {
      layout.restore();
      vi.unstubAllGlobals();
    });

    it("shows a full week in one table, naming each day once", async () => {
      renderEditor();

      await screen.findByRole("table", { name: "Your availability" });
      expect(screen.getAllByRole("table")).toHaveLength(1);
      expect(headings()).toEqual([
        "Time",
        "Sat 09/01",
        "Sun 10/01",
        "Mon 11/01",
        "Tue 12/01",
        "Wed 13/01",
        "Thu 14/01",
        "Fri 15/01",
      ]);
      screen.getByRole("button", { name: "Fri 15/01, 10:00 to 10:30" });
    });

    it("moves a week at a time, ending on the days that are left", async () => {
      renderEditor();

      await screen.findByRole("table", { name: "Your availability" });
      const next = screen.getByRole("button", { name: "Next days" });
      const previous = screen.getByRole("button", { name: "Previous days" });

      fireEvent.click(next);
      expect(headings()).toEqual([
        "Time",
        "Sat 16/01",
        "Sun 17/01",
        "Mon 18/01",
        "Tue 19/01",
        "Wed 20/01",
        "Thu 21/01",
        "Fri 22/01",
      ]);

      fireEvent.click(next);
      expect(headings()).toEqual(["Time", "Sat 23/01"]);
      expect(next.hasAttribute("disabled")).toBe(true);

      fireEvent.click(previous);
      expect(headings()[1]).toBe("Sat 16/01");
    });

    it("leaves nothing to save when a touch turns into a scroll", async () => {
      renderEditor();

      const touched = await screen.findByRole("button", {
        name: "Sat 09/01, 10:00 to 10:30",
      });
      fireEvent.pointerDown(touched, { button: 0, pointerType: "touch" });
      fireEvent.pointerCancel(window, { pointerType: "touch" });

      expect(touched.getAttribute("aria-pressed")).toBe("false");
      expect(
        screen
          .getByRole("button", { name: "Save availability" })
          .hasAttribute("disabled")
      ).toBe(true);
    });

    it("lists the week's days by weekday letter and day of the month", async () => {
      renderEditor();

      const first = await screen.findByRole("button", {
        name: "Show Sat 09/01",
      });
      within(first).getByText("S");
      within(first).getByText("9");
      expect(dayButtons()).toHaveLength(7);
      expect(dayButtons()[0]).toBe(first);
    });

    it("names the listed days in the person's date format", async () => {
      renderWithPreferences(
        <AvailabilityEditor
          event={event}
          label="Your availability"
          owner={{ memberId: MEMBER_ID }}
        />,
        { dateFormat: "ymd" }
      );

      await screen.findByRole("button", { name: "Show Sat 01-09" });
    });

    it("lists another week's days with its first two on screen", async () => {
      renderEditor();

      await screen.findByRole("button", { name: "Show Sat 09/01" });
      fireEvent.click(screen.getByRole("button", { name: "Next days" }));

      expect(dayButtons()[0]).toBe(
        screen.getByRole("button", { name: "Show Sat 16/01" })
      );
      expect(dayButtons()[6]).toBe(
        screen.getByRole("button", { name: "Show Fri 22/01" })
      );
      expect(
        screen.queryByRole("button", { name: "Show Sat 09/01" })
      ).toBeNull();
      expect(currentDays()).toEqual([
        "true",
        "true",
        null,
        null,
        null,
        null,
        null,
      ]);
    });

    it.each([
      {
        move: "sliding the row of days",
        goOn: slideToNextWeek,
        goBack: slideToPreviousWeek,
      },
      {
        move: "swiping the grid",
        goOn: () => {
          swipeGrid(LEFT);
        },
        goBack: () => {
          swipeGrid(RIGHT);
        },
      },
    ])(
      "runs on to the next week and back by $move",
      async ({ goBack, goOn }) => {
        renderEditor();
        await screen.findByRole("button", { name: "Show Sat 09/01" });

        goOn();
        expect(headings()).toHaveLength(8);
        expect(headings()[1]).toBe("Sat 16/01");
        expect(currentDays()).toEqual(FIRST_TWO);

        goBack();
        expect(headings()).toHaveLength(8);
        expect(headings()[1]).toBe("Sat 09/01");
        expect(currentDays()).toEqual(LAST_TWO);
      }
    );

    it("stops at the event's first and last weeks, and slides back from a short one", async () => {
      renderEditor();
      await screen.findByRole("button", { name: "Show Sat 09/01" });

      swipeGrid(RIGHT);
      expect(headings()[1]).toBe("Sat 09/01");
      expect(within(dayRow()).queryByText("8")).toBeNull();
      expect(currentDays()).toEqual(FIRST_TWO);

      slideToNextWeek();
      slideToNextWeek();
      expect(headings()).toEqual(["Time", "Sat 23/01"]);
      expect(currentDays()).toEqual(["true"]);

      swipeGrid(LEFT);
      expect(headings()).toEqual(["Time", "Sat 23/01"]);
      expect(within(dayRow()).queryByText("24")).toBeNull();

      slideToPreviousWeek();
      expect(headings()[1]).toBe("Sat 16/01");
      expect(currentDays()).toEqual(LAST_TWO);
    });

    it("keeps unsaved marks when slid to another week and back", async () => {
      renderEditor();
      fireEvent.click(
        await screen.findByRole("button", { name: "Sat 09/01, 10:00 to 10:30" })
      );

      slideToNextWeek();
      expect(headings()[1]).toBe("Sat 16/01");
      slideToPreviousWeek();

      expect(
        screen
          .getByRole("button", { name: "Sat 09/01, 10:00 to 10:30" })
          .getAttribute("aria-pressed")
      ).toBe("true");
      expect(
        screen
          .getByRole("button", { name: "Save availability" })
          .hasAttribute("disabled")
      ).toBe(false);
    });

    it("opens a week at its first two days from the buttons, even after sliding back", async () => {
      renderEditor();
      await screen.findByRole("button", { name: "Show Sat 09/01" });
      slideToNextWeek();
      slideToPreviousWeek();
      expect(currentDays()).toEqual(LAST_TWO);

      fireEvent.click(screen.getByRole("button", { name: "Next days" }));
      expect(headings()[1]).toBe("Sat 16/01");
      expect(currentDays()).toEqual(FIRST_TWO);

      fireEvent.click(screen.getByRole("button", { name: "Previous days" }));
      expect(headings()[1]).toBe("Sat 09/01");
      expect(currentDays()).toEqual(FIRST_TWO);
    });
  });
});
