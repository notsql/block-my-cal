import { describe, expect, it } from "vitest";

import {
  groupSlotsByDay,
  isTakingChoices,
} from "@/components/booking/slot-days";

import { publicEventFixture } from "./public-event-fixture";

const NOW = new Date("2027-01-05T00:00:00Z");
const slots = [
  new Date("2027-01-09T02:00:00Z"),
  new Date("2027-01-09T02:30:00Z"),
  new Date("2027-01-09T23:00:00Z"),
];

describe("groupSlotsByDay", () => {
  it("groups the times by day in the zone shown", () => {
    expect(groupSlotsByDay(slots, "Asia/Singapore")).toEqual([
      {
        day: "2027-01-09",
        label: "Sat 09/01",
        slots: [
          { time: "10:00", value: "2027-01-09T02:00:00.000Z" },
          { time: "10:30", value: "2027-01-09T02:30:00.000Z" },
        ],
      },
      {
        day: "2027-01-10",
        label: "Sun 10/01",
        slots: [{ time: "07:00", value: "2027-01-09T23:00:00.000Z" }],
      },
    ]);
  });

  it("moves times across midnight in another zone", () => {
    expect(
      groupSlotsByDay(slots, "Europe/London").map(({ day, slots: found }) => [
        day,
        found.map(({ time }) => time),
      ])
    ).toEqual([["2027-01-09", ["02:00", "02:30", "23:00"]]]);
  });
});

describe("isTakingChoices", () => {
  it.each([
    ["an open event", publicEventFixture(), true],
    ["a closed event", publicEventFixture({ status: "closed" }), false],
    [
      "a bulk event before its deadline",
      publicEventFixture({
        mode: "bulk",
        bulkDeadline: new Date("2027-01-06T00:00:00Z"),
      }),
      true,
    ],
    [
      "a bulk event past its deadline",
      publicEventFixture({
        mode: "bulk",
        bulkDeadline: new Date("2027-01-04T00:00:00Z"),
      }),
      false,
    ],
  ])("is %s: %s", (_case, event, expected) => {
    expect(isTakingChoices(event, NOW)).toBe(expected);
  });
});
