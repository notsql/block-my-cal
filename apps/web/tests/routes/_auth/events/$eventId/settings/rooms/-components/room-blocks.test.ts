import { describe, expect, it } from "vitest";

import { roomBlocks } from "@/routes/_auth/events/$eventId/settings/rooms/-components/room-blocks";

const NINE = 540;
const FIVE = 1020;
const END_OF_DAY = 1440;
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

// 09/01/2027 is a Saturday.
const request = (overrides: Partial<Parameters<typeof roomBlocks>[0]> = {}) =>
  roomBlocks({
    startsOn: "2027-01-09",
    endsOn: "2027-01-19",
    timeZone: "Asia/Singapore",
    from: NINE,
    to: FIVE,
    weekdays: EVERY_DAY,
    ...overrides,
  });

describe("roomBlocks", () => {
  it("gives one block for each chosen weekday, in the event's zone", () => {
    expect(request({ weekdays: [1, 2] })).toEqual(
      ["2027-01-11", "2027-01-12", "2027-01-18", "2027-01-19"].map((day) => ({
        startsAt: new Date(`${day}T09:00:00+08:00`),
        endsAt: new Date(`${day}T17:00:00+08:00`),
      }))
    );
  });

  it("includes the first and last day, Sunday being 0", () => {
    const blocks = request({ endsOn: "2027-01-17", weekdays: [0, 6] });

    expect(blocks.map(({ startsAt }) => startsAt)).toEqual([
      new Date("2027-01-09T09:00:00+08:00"),
      new Date("2027-01-10T09:00:00+08:00"),
      new Date("2027-01-16T09:00:00+08:00"),
      new Date("2027-01-17T09:00:00+08:00"),
    ]);
  });

  it("runs to midnight at the end of the day", () => {
    expect(request({ endsOn: "2027-01-09", to: END_OF_DAY })).toEqual([
      {
        startsAt: new Date("2027-01-09T09:00:00+08:00"),
        endsAt: new Date("2027-01-10T00:00:00+08:00"),
      },
    ]);
  });

  it("keeps the same clock times when the clocks change", () => {
    expect(
      request({
        startsOn: "2027-03-27",
        endsOn: "2027-03-28",
        timeZone: "Europe/London",
      })
    ).toEqual([
      {
        startsAt: new Date("2027-03-27T09:00:00Z"),
        endsAt: new Date("2027-03-27T17:00:00Z"),
      },
      {
        startsAt: new Date("2027-03-28T08:00:00Z"),
        endsAt: new Date("2027-03-28T16:00:00Z"),
      },
    ]);
  });

  it("covers 28 days of an event with no end date", () => {
    const blocks = request({ endsOn: null });

    expect(blocks).toHaveLength(28);
    expect(blocks.at(-1)?.startsAt).toEqual(
      new Date("2027-02-05T09:00:00+08:00")
    );
  });

  it("gives none when no chosen weekday occurs", () => {
    expect(request({ endsOn: "2027-01-10", weekdays: [1] })).toEqual([]);
  });
});
