import { QueryClient } from "@tanstack/react-query";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AvailabilityEditor } from "@/routes/_auth/events/$eventId/availability/-components/availability-editor";

import { blockTimes } from "../../../../../../block-times";
import { click, mouseDown } from "../../../../../../click";
import { pressSpace } from "../../../../../../press-space";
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

// The viewer's own zone, which is not the event's unless a test says so.
const { viewer } = vi.hoisted(() => ({
  viewer: { timeZone: "America/New_York" },
}));

vi.mock("@/lib/local-time-zone", () => ({
  localTimeZone: () => viewer.timeZone,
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

const todays = () =>
  screen
    .getAllByRole("columnheader")
    .filter((heading) => heading.getAttribute("aria-current") === "date");

const follows = (earlier: Element, later: Element): boolean =>
  earlier.compareDocumentPosition(later) === Node.DOCUMENT_POSITION_FOLLOWING;

const dayButtons = () =>
  within(screen.getByRole("group", { name: "Days" })).getAllByRole("button");
const currentDays = () =>
  dayButtons().map((button) => button.getAttribute("aria-current"));

const FIRST_TWO = ["true", "true", null, null, null, null, null];
const LAST_TWO = [null, null, null, null, null, "true", "true"];
const LEFT = -120;
const RIGHT = 120;
const TEN_O_CLOCK = /, 10:00 to 10:15$/u;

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
    viewer.timeZone = "America/New_York";
    calls.list
      .mockReset()
      .mockResolvedValue([
        { id: "blk_1", startsAt: at("09:00"), endsAt: at("10:00") },
      ]);
    calls.set.mockReset().mockResolvedValue([]);
  });

  describe("before the saved availability has loaded", () => {
    const renderLoading = async () => {
      const answer = Promise.withResolvers<object[]>();
      calls.list.mockReturnValue(answer.promise);
      renderWithRouter(
        <AvailabilityEditor
          event={event}
          heading={<h1>Availability</h1>}
          label="Your availability"
          owner={{ memberId: MEMBER_ID }}
        />,
        "/",
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      );

      await screen.findByRole("heading", { name: "Availability" });
      screen.getByRole("button", { name: "Next days" });
      screen.getByRole("status", { name: "Loading availability" });
      expect(screen.queryByRole("table")).toBeNull();

      return answer;
    };
    const expectLoaded = async () => {
      await screen.findByRole("table", { name: "Your availability" });
      expect(
        screen.queryByRole("status", { name: "Loading availability" })
      ).toBeNull();
    };

    it("shows no timetable to mark, then the saved time once it arrives", async () => {
      const answer = await renderLoading();

      answer.resolve([{ startsAt: at("09:00"), endsAt: at("10:00") }]);

      await expectLoaded();
      expect(blockTimes()).toEqual({
        "Sat 09/01, 09:00 to 09:15": "09:00 – 10:00",
      });
    });

    it("shows the timetable when the saved time cannot be loaded", async () => {
      const answer = await renderLoading();

      answer.reject(new Error("Offline"));

      await expectLoaded();
    });
  });

  it("saves the time marked free alongside what was saved", async () => {
    renderEditor();

    const save = await screen.findByRole("button", {
      name: "Save availability",
    });
    expect(save.hasAttribute("disabled")).toBe(true);

    fireEvent.click(
      await screen.findByRole("button", { name: "Sat 09/01, 10:00 to 10:15" })
    );
    fireEvent.click(save);

    await waitFor(() => {
      expect(calls.set).toHaveBeenCalled();
    });
    expect(calls.set.mock.calls[0]?.[0]).toEqual({
      eventId: event.id,
      owner: { memberId: MEMBER_ID },
      blocks: [{ startsAt: at("09:00"), endsAt: at("10:15") }],
    });
  });

  describe("for interviews of an hour", () => {
    const renderHourly = () => {
      calls.list.mockResolvedValue([]);
      renderWithRouter(
        <AvailabilityEditor
          event={eventFixture({ slotMinutes: 60 })}
          label="Your availability"
          owner={{ memberId: MEMBER_ID }}
        />
      );
    };
    const tap = (target: Element) => {
      const touch = { button: 0, pointerId: 1, pointerType: "touch" };
      fireEvent.pointerDown(target, touch);
      fireEvent.pointerUp(target, touch);
      fireEvent.click(target, { detail: 1 });
    };

    it.each([
      {
        does: "only the cell clicked",
        mark: click,
        pressed: "08:00 to 08:15",
        saved: { startsAt: at("08:00"), endsAt: at("08:15") },
      },
      {
        does: "only the day's last cell when clicked",
        mark: click,
        pressed: "19:45 to 20:00",
        saved: { startsAt: at("19:45"), endsAt: at("20:00") },
      },
      {
        does: "only the cell pressed from the keyboard",
        mark: pressSpace,
        pressed: "10:00 to 10:15",
        saved: { startsAt: at("10:00"), endsAt: at("10:15") },
      },
      {
        does: "a whole interview with a finger's tap, earlier where the day ends too soon",
        mark: tap,
        pressed: "19:45 to 20:00",
        saved: { startsAt: at("19:00"), endsAt: at("20:00") },
      },
    ])("marks and saves $does", async ({ mark, pressed, saved }) => {
      renderHourly();

      mark(
        await screen.findByRole("button", { name: `Sat 09/01, ${pressed}` })
      );
      fireEvent.click(
        screen.getByRole("button", { name: "Save availability" })
      );

      await waitFor(() => {
        expect(calls.set).toHaveBeenCalledOnce();
      });
      expect(calls.set.mock.calls[0]?.[0].blocks).toEqual([saved]);
    });

    it("shows only the first cell while the mouse is held, then those dragged across", async () => {
      renderHourly();
      const first = await screen.findByRole("button", {
        name: "Sat 09/01, 10:00 to 10:15",
      });

      mouseDown(first);
      expect(screen.getAllByRole("button", { pressed: true })).toEqual([first]);

      fireEvent.pointerEnter(
        screen.getByRole("button", { name: "Sat 09/01, 10:15 to 10:30" }),
        { pointerType: "mouse" }
      );
      expect(blockTimes()).toEqual({
        "Sat 09/01, 10:00 to 10:15": "10:00 – 10:30",
      });
    });
  });

  it("puts unsaved changes back when discarded", async () => {
    renderEditor();

    const free = await screen.findByRole("button", {
      name: "Sat 09/01, 09:00 to 09:15",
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

    await screen.findByRole("button", { name: "Sat 09/01, mark all day" });
    fireEvent.click(screen.getByRole("button", { name: "Next days" }));

    await screen.findByRole("button", { name: "Sat 16/01, mark all day" });
    fireEvent.click(screen.getByRole("button", { name: "Next days" }));

    await screen.findByRole("button", { name: "Sat 23/01, mark all day" });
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

  it("does not name the time zone to somebody already in it", async () => {
    viewer.timeZone = "Asia/Singapore";
    renderEditor();

    await screen.findByRole("button", { name: "Save availability" });
    expect(document.body.textContent).not.toContain("Times are in");
    expect(document.body.textContent).not.toContain("Singapore");
  });

  describe("for an event with working hours", () => {
    const renderWithHours = () =>
      renderWithRouter(
        <AvailabilityEditor
          event={eventFixture({ startTime: "10:00", endTime: "18:00" })}
          label="Your availability"
          owner={{ memberId: MEMBER_ID }}
        />
      );
    const rowTimes = () =>
      screen.getAllByRole("rowheader").map((row) => row.textContent);

    it("shows those hours, says so, and reveals the rest when asked", async () => {
      renderWithHours();

      await screen.findByRole("button", { name: "Sat 09/01, 10:00 to 10:15" });
      screen.getByRole("button", { name: "Sat 09/01, 17:45 to 18:00" });
      expect(rowTimes()).toHaveLength(32);
      screen.getByText(
        "Times are in Asia/Singapore. Guests are offered 10:00 to 18:00."
      );

      fireEvent.click(screen.getByRole("switch", { name: "Show all hours" }));

      await screen.findByRole("button", { name: "Sat 09/01, 00:00 to 00:15" });
      expect(rowTimes()).toHaveLength(96);
    });

    it("says only the hours to somebody in the event's time zone", async () => {
      viewer.timeZone = "Asia/Singapore";
      renderWithHours();

      await screen.findByText("Guests are offered 10:00 to 18:00.");
    });

    it("keeps time saved outside them when the hours shown are marked", async () => {
      const early = { startsAt: at("07:00"), endsAt: at("07:30") };
      const late = { startsAt: at("20:00"), endsAt: at("21:00") };
      calls.list.mockResolvedValue([
        early,
        { startsAt: at("10:00"), endsAt: at("10:30") },
        late,
      ]);
      renderWithHours();
      const marked = await screen.findByRole("button", {
        name: "Sat 09/01, 10:00 to 10:15",
      });
      await waitFor(() => {
        expect(marked.getAttribute("aria-pressed")).toBe("true");
      });

      fireEvent.click(
        screen.getByRole("button", { name: "Sat 09/01, mark all day" })
      );
      fireEvent.click(
        screen.getByRole("button", { name: "Save availability" })
      );

      await waitFor(() => {
        expect(calls.set).toHaveBeenCalledOnce();
      });
      expect(calls.set.mock.calls[0]?.[0].blocks).toEqual([
        early,
        { startsAt: at("10:00"), endsAt: at("18:00") },
        late,
      ]);
    });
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
      await screen.findByRole("button", { name: "Sat 09/01, 10:00 to 10:15" })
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

    await screen.findByRole("button", { name: "Sat 01-09, mark all day" });
    screen.getByRole("rowheader", { name: "8 am" });
    fireEvent.click(
      await screen.findByRole("button", {
        name: "Sat 01-09, 10:00 am to 10:15 am",
      })
    );
    fireEvent.click(screen.getByRole("button", { name: "Save availability" }));

    await waitFor(() => {
      expect(calls.set.mock.calls[0]?.[0]).toMatchObject({
        blocks: [{ startsAt: at("09:00"), endsAt: at("10:15") }],
      });
    });
  });

  describe("on a wide screen", () => {
    const block = (startsAt: Date, endsAt: Date) => ({ startsAt, endsAt });
    const MIDNIGHT = new Date("2027-01-10T00:00:00+08:00");
    const sunday = block(
      new Date("2027-01-10T11:00:00+08:00"),
      new Date("2027-01-10T11:10:00+08:00")
    );

    const press = async (name: string) => {
      fireEvent.click(await screen.findByRole("button", { name }));
    };
    const loaded = () =>
      waitFor(() => {
        expect(
          screen
            .getByRole("button", { name: "Sat 09/01, 09:00 to 09:15" })
            .getAttribute("aria-pressed")
        ).toBe("true");
      });
    const savedAs = async () => {
      fireEvent.click(
        screen.getByRole("button", { name: "Save availability" })
      );
      await waitFor(() => {
        expect(calls.set).toHaveBeenCalledOnce();
      });

      return calls.set.mock.calls[0]?.[0].blocks;
    };

    it("marks 08:00 to 20:00 from a day's heading, and sends it only on save", async () => {
      const early = block(at("07:00"), at("07:10"));
      calls.list.mockResolvedValue([
        early,
        block(at("09:00"), at("10:00")),
        sunday,
      ]);
      renderEditor();
      await loaded();

      await press("Sat 09/01, mark all day");
      await screen.findByRole("button", { name: "Sat 09/01, clear all day" });
      expect(calls.set).not.toHaveBeenCalled();

      expect(await savedAs()).toEqual([
        early,
        block(at("08:00"), at("20:00")),
        sunday,
      ]);
    });

    it("marks the full day when every hour is shown", async () => {
      renderEditor();
      await loaded();

      fireEvent.click(screen.getByRole("switch", { name: "Show all hours" }));
      await press("Sat 09/01, mark all day");

      expect(await savedAs()).toEqual([block(at("00:00"), MIDNIGHT)]);
    });

    it("clears the hours shown and keeps marked time outside them", async () => {
      calls.list.mockResolvedValue([block(at("07:00"), at("21:00")), sunday]);
      renderEditor();
      await loaded();

      await press("Sat 09/01, clear all day");
      await screen.findByRole("button", { name: "Sat 09/01, mark all day" });
      expect(calls.set).not.toHaveBeenCalled();

      expect(await savedAs()).toEqual([
        block(at("07:00"), at("08:00")),
        block(at("20:00"), at("21:00")),
        sunday,
      ]);
    });

    it("counts a day as marked by the hours shown", async () => {
      calls.list.mockResolvedValue([block(at("08:00"), at("20:00"))]);
      renderEditor();
      await screen.findByRole("button", { name: "Sat 09/01, clear all day" });

      fireEvent.click(screen.getByRole("switch", { name: "Show all hours" }));

      await screen.findByRole("button", { name: "Sat 09/01, mark all day" });
    });

    it("writes each block's times, and updates them as cells are marked", async () => {
      renderEditor();
      await loaded();
      expect(blockTimes()).toEqual({
        "Sat 09/01, 09:00 to 09:15": "09:00 – 10:00",
      });

      await press("Sat 09/01, 10:00 to 10:15");

      expect(blockTimes()).toEqual({
        "Sat 09/01, 09:00 to 09:15": "09:00 – 10:15",
      });
    });

    it("writes block times on the 12-hour clock for someone who chose it", async () => {
      renderWithPreferences(
        <AvailabilityEditor
          event={event}
          label="Your availability"
          owner={{ memberId: MEMBER_ID }}
        />,
        { timeFormat: "12h" }
      );

      await screen.findByRole("table", { name: "Your availability" });
      await waitFor(() => {
        expect(blockTimes()).toEqual({
          "Sat 09/01, 9:00 am to 9:15 am": "9:00 am – 10:00 am",
        });
      });
    });

    it.each(["dmy", "ymd"] as const)(
      "heads each day with its weekday and day of the month for someone using %s dates",
      async (dateFormat) => {
        renderWithPreferences(
          <AvailabilityEditor
            event={event}
            label="Your availability"
            owner={{ memberId: MEMBER_ID }}
          />,
          { dateFormat }
        );

        await screen.findByRole("table", { name: "Your availability" });
        expect(headings()).toEqual([
          "Time",
          "Sat 9",
          "Sun 10",
          "Mon 11",
          "Tue 12",
          "Wed 13",
          "Thu 14",
          "Fri 15",
        ]);
        screen.getByRole("button", {
          name: `Sat ${dateFormat === "ymd" ? "01-09" : "09/01"}, mark all day`,
        });
      }
    );

    it("names the months on screen, not the dates, as the days change", async () => {
      renderWithRouter(
        <AvailabilityEditor
          event={eventFixture({ startsOn: "2027-01-19", endsOn: "2027-02-08" })}
          label="Your availability"
          owner={{ memberId: MEMBER_ID }}
        />
      );

      await screen.findByText("January 2027");
      expect(screen.queryByText("19/01 – 25/01")).toBeNull();

      await press("Next days");
      screen.getByText("January – February 2027");
      expect(screen.queryByText("January 2027")).toBeNull();

      await press("Next days");
      screen.getByText("February 2027");

      await press("Previous days");
      screen.getByText("January – February 2027");
    });

    it("names both years when the days run into a new one", async () => {
      renderWithRouter(
        <AvailabilityEditor
          event={eventFixture({ startsOn: "2026-12-28", endsOn: "2027-01-10" })}
          label="Your availability"
          owner={{ memberId: MEMBER_ID }}
        />
      );

      await screen.findByText("December 2026 – January 2027");
    });

    it("keeps the hours switch by the save buttons, below the timetable", async () => {
      renderEditor();
      await loaded();
      await press("Sat 09/01, 10:00 to 10:15");

      // Finding one by role also means there is no second switch.
      const hours = screen.getByRole("switch", { name: "Show all hours" });
      const discard = screen.getByRole("button", { name: "Discard changes" });
      expect(follows(screen.getByRole("table"), hours)).toBe(true);
      expect(follows(hours, discard)).toBe(true);
      expect(
        follows(hours, screen.getByText("Times are in Asia/Singapore."))
      ).toBe(true);
      screen.getByText("Unsaved changes");
    });

    it.each([
      { whose: "a member", owner: { memberId: MEMBER_ID } },
      {
        whose: "a room",
        owner: { roomId: "room_01jh0000000000000000000001" },
      },
    ])(
      "names the time zone once, below the timetable and before the save buttons, for $whose",
      async ({ owner }) => {
        renderWithRouter(
          <AvailabilityEditor
            event={event}
            label="Availability"
            owner={owner}
          />
        );
        await loaded();
        await press("Sat 09/01, 10:00 to 10:15");

        // Finding one by text also means the toolbar has no second note.
        const zone = screen.getByText("Times are in Asia/Singapore.");
        expect(follows(screen.getByRole("table"), zone)).toBe(true);
        expect(follows(zone, screen.getByText("Unsaved changes"))).toBe(true);
        expect(
          follows(zone, screen.getByRole("button", { name: "Discard changes" }))
        ).toBe(true);
      }
    );

    it("says there are unsaved changes until they are undone by hand", async () => {
      renderEditor();
      await loaded();
      expect(screen.queryByText("Unsaved changes")).toBeNull();

      await press("Sat 09/01, 10:00 to 10:15");
      screen.getByText("Unsaved changes");

      await press("Sat 09/01, 10:00 to 10:15");
      expect(screen.queryByText("Unsaved changes")).toBeNull();
    });

    it("stops saying so once they are discarded", async () => {
      renderEditor();
      await loaded();
      await press("Sat 09/01, 10:00 to 10:15");
      screen.getByText("Unsaved changes");

      await press("Discard changes");

      expect(screen.queryByText("Unsaved changes")).toBeNull();
    });

    it("stops saying so once they are saved", async () => {
      renderEditor();
      await loaded();
      await press("Sat 09/01, 10:00 to 10:15");
      screen.getByText("Unsaved changes");

      calls.list.mockResolvedValue([block(at("09:00"), at("10:15"))]);
      await press("Save availability");

      await waitFor(() => {
        expect(screen.queryByText("Unsaved changes")).toBeNull();
      });
      expect(calls.set).toHaveBeenCalledOnce();
    });

    it("does all of this for a room too", async () => {
      renderWithRouter(
        <AvailabilityEditor
          event={event}
          label="Availability for Lab 2"
          owner={{ roomId: "room_01jh0000000000000000000001" }}
        />
      );
      await screen.findByRole("table", { name: "Availability for Lab 2" });
      await loaded();

      await press("Sat 09/01, mark all day");

      expect(blockTimes()).toEqual({
        "Sat 09/01, 08:00 to 08:15": "08:00 – 20:00",
      });
      screen.getByText("Unsaved changes");
      expect(headings()[1]).toBe("Sat 9");
      screen.getByRole("rowheader", { name: "08:00" });
      screen.getByText("January 2027");
      expect(
        follows(
          screen.getByRole("table"),
          screen.getByRole("switch", { name: "Show all hours" })
        )
      ).toBe(true);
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
      vi.useRealTimers();
    });

    it("shows a full week in one table, naming each day once", async () => {
      renderEditor();

      await screen.findByRole("table", { name: "Your availability" });
      expect(screen.getAllByRole("table")).toHaveLength(1);
      expect(headings()).toEqual([
        "Time",
        "Sat 9",
        "Sun 10",
        "Mon 11",
        "Tue 12",
        "Wed 13",
        "Thu 14",
        "Fri 15",
      ]);
      screen.getByRole("button", { name: "Fri 15/01, 10:00 to 10:15" });
    });

    it("leaves out the wide screen's day buttons and unsaved note, but keeps its block times and hour labels", async () => {
      const markTen = async () => {
        const saved = await screen.findByRole("button", {
          name: "Sat 09/01, 09:00 to 09:15",
        });
        await waitFor(() => {
          expect(saved.getAttribute("aria-pressed")).toBe("true");
        });
        fireEvent.click(
          await screen.findByRole("button", {
            name: "Sat 09/01, 10:00 to 10:15",
          })
        );
        await waitFor(() => {
          expect(
            screen
              .getByRole("button", { name: "Save availability" })
              .hasAttribute("disabled")
          ).toBe(false);
        });
      };
      vi.unstubAllGlobals();
      const { unmount } = renderEditor();
      await markTen();
      screen.getByRole("button", { name: "Sat 09/01, mark all day" });
      expect(Object.keys(blockTimes())).toHaveLength(1);
      screen.getByText("Unsaved changes");
      screen.getByRole("rowheader", { name: "08:00" });
      unmount();

      stubPhone();
      renderEditor();
      await markTen();

      for (const heading of screen.getAllByRole("columnheader")) {
        expect(within(heading).queryByRole("button")).toBeNull();
      }
      expect(headings()[1]).toBe("Sat 9");
      expect(blockTimes()).toEqual({
        "Sat 09/01, 09:00 to 09:15": "09:00 – 10:15",
      });
      expect(screen.queryByText("Unsaved changes")).toBeNull();
      screen.getByRole("rowheader", { name: "08:00" });
      screen.getByText("Times are in Asia/Singapore.");
    });

    it("names the month once, not the dates, and marks today, as a wide screen does", async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(at("12:00"));
      renderEditor();
      await screen.findByRole("table", { name: "Your availability" });

      expect(todays().map((heading) => heading.textContent)).toEqual(["Sat 9"]);
      // Finding one by text also means there is no second copy.
      screen.getByText("January 2027");
      screen.getByRole("button", { name: "Previous days" });
      screen.getByRole("button", { name: "Next days" });
      expect(screen.queryByText("09/01 – 15/01")).toBeNull();
    });

    it("names both years when the days run into a new one", async () => {
      renderWithRouter(
        <AvailabilityEditor
          event={eventFixture({ startsOn: "2026-12-28", endsOn: "2027-01-10" })}
          label="Your availability"
          owner={{ memberId: MEMBER_ID }}
        />
      );

      await screen.findByText("December 2026 – January 2027");
    });

    it("runs its save bar from the hours switch to the time zone, Discard and Save", async () => {
      renderEditor();
      await screen.findByRole("table", { name: "Your availability" });

      const hours = screen.getByRole("switch", { name: "Show all hours" });
      const zone = screen.getByText("Times are in Asia/Singapore.");
      const discard = screen.getByRole("button", { name: "Discard changes" });
      const save = screen.getByRole("button", { name: "Save availability" });
      expect(follows(hours, zone)).toBe(true);
      expect(follows(zone, discard)).toBe(true);
      expect(follows(discard, save)).toBe(true);
    });

    it("moves a week at a time, ending on the days that are left", async () => {
      renderEditor();

      await screen.findByRole("table", { name: "Your availability" });
      const next = screen.getByRole("button", { name: "Next days" });
      const previous = screen.getByRole("button", { name: "Previous days" });

      fireEvent.click(next);
      expect(headings()).toEqual([
        "Time",
        "Sat 16",
        "Sun 17",
        "Mon 18",
        "Tue 19",
        "Wed 20",
        "Thu 21",
        "Fri 22",
      ]);

      fireEvent.click(next);
      expect(headings()).toEqual(["Time", "Sat 23"]);
      expect(next.hasAttribute("disabled")).toBe(true);

      fireEvent.click(previous);
      expect(headings()[1]).toBe("Sat 16");
    });

    it("leaves nothing to save when a touch turns into a scroll", async () => {
      renderEditor();

      const touched = await screen.findByRole("button", {
        name: "Sat 09/01, 10:00 to 10:15",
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
        expect(headings()[1]).toBe("Sat 16");
        expect(currentDays()).toEqual(FIRST_TWO);

        goBack();
        expect(headings()).toHaveLength(8);
        expect(headings()[1]).toBe("Sat 9");
        expect(currentDays()).toEqual(LAST_TWO);
      }
    );

    it("stops at the event's first and last weeks, and slides back from a short one", async () => {
      renderEditor();
      await screen.findByRole("button", { name: "Show Sat 09/01" });

      swipeGrid(RIGHT);
      expect(headings()[1]).toBe("Sat 9");
      expect(within(dayRow()).queryByText("8")).toBeNull();
      expect(currentDays()).toEqual(FIRST_TWO);

      slideToNextWeek();
      slideToNextWeek();
      expect(headings()).toEqual(["Time", "Sat 23"]);
      expect(currentDays()).toEqual(["true"]);

      swipeGrid(LEFT);
      expect(headings()).toEqual(["Time", "Sat 23"]);
      expect(within(dayRow()).queryByText("24")).toBeNull();

      slideToPreviousWeek();
      expect(headings()[1]).toBe("Sat 16");
      expect(currentDays()).toEqual(LAST_TWO);
    });

    it("keeps unsaved marks when slid to another week and back", async () => {
      renderEditor();
      fireEvent.click(
        await screen.findByRole("button", { name: "Sat 09/01, 10:00 to 10:15" })
      );

      slideToNextWeek();
      expect(headings()[1]).toBe("Sat 16");
      slideToPreviousWeek();

      expect(
        screen
          .getByRole("button", { name: "Sat 09/01, 10:00 to 10:15" })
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
      expect(headings()[1]).toBe("Sat 16");
      expect(currentDays()).toEqual(FIRST_TWO);

      fireEvent.click(screen.getByRole("button", { name: "Previous days" }));
      expect(headings()[1]).toBe("Sat 9");
      expect(currentDays()).toEqual(FIRST_TWO);
    });
  });
});
