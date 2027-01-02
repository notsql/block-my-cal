import { describe, expect, it } from "vitest";

import {
  calendarCells,
  cellKey,
} from "@/routes/_auth/events/$eventId/-components/schedule/calendar-cells";
import type { Meeting } from "@/routes/_auth/events/$eventId/-components/schedule/meeting-types";

import { eventFixture } from "../event-fixture";
import { meetingFixture } from "./meeting-fixture";

const DAY = "2027-01-09";
const NEXT_DAY = "2027-01-10";

// Singapore times, the event's zone.
const meeting = (
  id: string,
  from: string,
  to: string,
  { endDay = DAY, ...overrides }: Partial<Meeting> & { endDay?: string } = {}
) =>
  meetingFixture({
    id,
    startsAt: new Date(`${DAY}T${from}:00+08:00`),
    endsAt: new Date(`${endDay}T${to}:00+08:00`),
    ...overrides,
  });

const minutesAt = (clock: string) => {
  const [hours = 0, minutes = 0] = clock.split(":").map(Number);

  return hours * 60 + minutes;
};

// Each meeting's lane and its group's number of lanes, by id.
const lanesOf = (meetings: Meeting[]) => {
  const { byCell } = calendarCells(meetings, eventFixture());

  return Object.fromEntries(
    [...byCell.values()]
      .flat()
      .map(({ lane, lanes, meeting: { id } }) => [id, { lane, lanes }])
  );
};

describe("calendarCells", () => {
  it("places a meeting at its exact start, in the cell it starts in, for as long as it lasts", () => {
    const late = meeting("late", "11:10", "11:55");

    const { byCell, cell } = calendarCells(
      [late],
      eventFixture({ slotMinutes: 45 })
    );

    expect(cell).toBe(45);
    expect([...byCell]).toEqual([
      [
        cellKey(DAY, minutesAt("10:30")),
        [{ meeting: late, fromMinutes: 40, minutes: 45, lane: 0, lanes: 1 }],
      ],
    ]);
  });

  it("lists a cell's meetings earliest first, whatever order they come in", () => {
    const { byCell } = calendarCells(
      [meeting("second", "10:15", "10:30"), meeting("first", "10:00", "10:15")],
      eventFixture()
    );

    expect(
      byCell
        .get(cellKey(DAY, minutesAt("10:00")))
        ?.map((placed) => [placed.meeting.id, placed.fromMinutes])
    ).toEqual([
      ["first", 0],
      ["second", 15],
    ]);
  });

  it("puts overlapping meetings side by side, cancelled ones too, but not those that only touch", () => {
    expect(
      lanesOf([
        meeting("a", "10:00", "11:00"),
        meeting("b", "10:30", "11:00", { status: "cancelled" }),
        meeting("touching", "11:00", "11:30"),
      ])
    ).toEqual({
      a: { lane: 0, lanes: 2 },
      b: { lane: 1, lanes: 2 },
      touching: { lane: 0, lanes: 1 },
    });
  });

  it("shares lanes across a chain of overlaps, using one again once it is free", () => {
    expect(
      lanesOf([
        meeting("a", "10:00", "11:00"),
        meeting("b", "10:30", "12:00"),
        meeting("c", "11:00", "12:30"),
      ])
    ).toEqual({
      a: { lane: 0, lanes: 2 },
      b: { lane: 1, lanes: 2 },
      c: { lane: 0, lanes: 2 },
    });
  });

  it("draws a meeting under 15 minutes as 15, and judges overlaps by that", () => {
    const short = meeting("short", "10:00", "10:05");
    const next = meeting("next", "10:10", "10:40");

    const { byCell } = calendarCells([short, next], eventFixture());

    expect(byCell.get(cellKey(DAY, minutesAt("10:00")))).toEqual([
      { meeting: short, fromMinutes: 0, minutes: 15, lane: 0, lanes: 2 },
      { meeting: next, fromMinutes: 10, minutes: 30, lane: 1, lanes: 2 },
    ]);
  });

  it("shows every hour once a meeting ends after the working hours", () => {
    const event = eventFixture({ startTime: "10:00", endTime: "18:00" });
    const rowsWith = (to: string) =>
      calendarCells([meeting("last", "17:30", to)], event).rows;

    expect(rowsWith("18:00")).toHaveLength(16);
    expect(rowsWith("18:15")).toHaveLength(48);
  });

  it("stops a meeting that runs past midnight at the day's end", () => {
    const overnight = meeting("overnight", "23:15", "00:30", {
      endDay: NEXT_DAY,
    });

    const { byCell, rows } = calendarCells([overnight], eventFixture());

    expect(rows).toHaveLength(48);
    expect([...byCell]).toEqual([
      [
        cellKey(DAY, minutesAt("23:00")),
        [
          {
            meeting: overnight,
            fromMinutes: 15,
            minutes: 45,
            lane: 0,
            lanes: 1,
          },
        ],
      ],
    ]);
  });
});
