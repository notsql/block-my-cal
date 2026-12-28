import { describe, expect, it } from "vitest";

import { minutesOfDay, toZonedClockTime } from "@/lib/zoned-clock-time";
import { exampleTimes } from "@/routes/_auth/events/$eventId/form/-components/example-times";

const TEN = 600;
const FOUR_PM = 960;

const EVENT = {
  endsOn: "2027-01-23",
  endTime: null,
  slotMinutes: 30,
  startsOn: "2027-01-09",
  startTime: null,
  timeZone: "Asia/Singapore",
};

type Overrides = Partial<
  Omit<typeof EVENT, "endsOn" | "endTime" | "startTime"> & {
    endsOn: string | null;
    endTime: string | null;
    startTime: string | null;
  }
>;

const eventWith = (overrides: Overrides) => ({ ...EVENT, ...overrides });

// Each offered slot by the event's own clock, in minutes after midnight.
const clocks = (overrides: Overrides) => {
  const { slotMinutes, timeZone } = eventWith(overrides);

  return exampleTimes(eventWith(overrides)).offered.map((start) => {
    const [day = "", time = ""] = toZonedClockTime(start, timeZone).split("T");
    const from = minutesOfDay(time);

    return { day, from, until: from + slotMinutes };
  });
};

const startsByDay = (overrides: Overrides) =>
  exampleTimes(eventWith(overrides)).days.map((day) =>
    clocks(overrides)
      .filter((slot) => slot.day === day)
      .map(({ from }) => from)
  );

describe("exampleTimes", () => {
  it.each([
    [
      "the first five of a longer event",
      {},
      ["2027-01-09", "2027-01-10", "2027-01-11", "2027-01-12", "2027-01-13"],
    ],
    [
      "no further than the event's end",
      { endsOn: "2027-01-11" },
      ["2027-01-09", "2027-01-10", "2027-01-11"],
    ],
    ["the one day there is", { endsOn: "2027-01-09" }, ["2027-01-09"]],
    [
      "five, into another year, without an end",
      { endsOn: null, startsOn: "2027-12-30" },
      ["2027-12-30", "2027-12-31", "2028-01-01", "2028-01-02", "2028-01-03"],
    ],
    [
      "each day once when the clocks change",
      { endsOn: null, startsOn: "2027-03-26", timeZone: "Europe/London" },
      ["2027-03-26", "2027-03-27", "2027-03-28", "2027-03-29", "2027-03-30"],
    ],
  ])("shows %s", (_case, overrides, days) => {
    expect(exampleTimes(eventWith(overrides)).days).toEqual(days);
  });

  it.each([
    { slotMinutes: 5 },
    { slotMinutes: 30 },
    { slotMinutes: 45 },
    { slotMinutes: 120 },
    { slotMinutes: 240 },
    { endsOn: "2027-01-09" },
    { endsOn: null },
    // The clocks go forward on the 28th, and on the 14th.
    { startsOn: "2027-03-26", endsOn: null, timeZone: "Europe/London" },
    { startsOn: "2027-03-12", endsOn: null, timeZone: "America/New_York" },
    // The clocks go back on the 31st.
    { startsOn: "2027-10-29", endsOn: null, timeZone: "Europe/London" },
  ])("has free times every day, from 10:00 to 16:00 there: %o", (overrides) => {
    const slots = clocks(overrides);

    expect([...new Set(slots.map(({ day }) => day))]).toEqual(
      exampleTimes(eventWith(overrides)).days
    );
    for (const { from, until } of slots) {
      expect(from).toBeGreaterThanOrEqual(TEN);
      expect(until).toBeLessThanOrEqual(FOUR_PM);
    }
  });

  it.each([
    {
      which: "10:00 to 16:00 cut to the event's hours",
      overrides: { startTime: "13:00", endTime: "18:00" },
      opens: 780,
      closes: FOUR_PM,
    },
    {
      which: "the event's hours, for short slots",
      overrides: { slotMinutes: 10, startTime: "10:10", endTime: "15:50" },
      opens: 610,
      closes: 950,
    },
    {
      which: "the event's hours when they miss 10:00 to 16:00",
      overrides: { startTime: "17:00", endTime: "21:00" },
      opens: 1020,
      closes: 1260,
    },
  ])(
    "has free times every day within $which",
    ({ closes, opens, overrides }) => {
      const slots = clocks(overrides);

      expect([...new Set(slots.map(({ day }) => day))]).toEqual(
        exampleTimes(eventWith(overrides)).days
      );
      for (const { from, until } of slots) {
        expect(from).toBeGreaterThanOrEqual(opens);
        expect(until).toBeLessThanOrEqual(closes);
      }
    }
  );

  // Too long to be sure of fitting between 10:00 and 16:00.
  it.each([360, 480])(
    "still has a time every day for slots of %i minutes",
    (slotMinutes) => {
      const slots = clocks({ slotMinutes });

      expect([...new Set(slots.map(({ day }) => day))]).toEqual(
        exampleTimes(eventWith({ slotMinutes })).days
      );
      for (const { from, until } of slots) {
        expect(from).toBeLessThan(FOUR_PM);
        expect(until).toBeGreaterThan(TEN);
      }
    }
  );

  it.each([5, 30, 45, 240, 480])(
    "gives slots of %i minutes in order, none overlapping",
    (slotMinutes) => {
      const starts = exampleTimes(eventWith({ slotMinutes })).offered.map(
        (start) => start.getTime()
      );

      for (const [index, start] of starts.slice(1).entries()) {
        expect(start - (starts[index] ?? 0)).toBeGreaterThanOrEqual(
          slotMinutes * 60_000
        );
      }
    }
  );

  it("differs from one day to the next", () => {
    const days = startsByDay({});

    for (const [index, starts] of days.slice(1).entries()) {
      expect(starts).not.toEqual(days[index]);
    }
  });

  it.each([
    {},
    { endsOn: "2027-01-09" },
    { slotMinutes: 45 },
    { slotMinutes: 480 },
    { endsOn: "2027-01-09", slotMinutes: 480 },
  ])("picks one or two of the times on offer: %o", (overrides) => {
    const { offered, picked } = exampleTimes(eventWith(overrides));
    const values = picked.map((start) => start.getTime());

    expect([1, 2]).toContain(new Set(values).size);
    expect(values).toHaveLength(new Set(values).size);
    expect(offered.map((start) => start.getTime())).toEqual(
      expect.arrayContaining(values)
    );
  });

  it("is the same every time for the same event", () => {
    expect(exampleTimes(eventWith({}))).toEqual(exampleTimes(eventWith({})));
  });
});
