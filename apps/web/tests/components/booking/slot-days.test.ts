import { DEFAULT_PREFERENCES } from "@bmc/models/user";
import { describe, expect, it } from "vitest";

import {
  groupSlotsByDay,
  isTakingChoices,
  rangesByDay,
} from "@/components/booking/slot-days";
import { createFormat } from "@/lib/format";

import { publicEventFixture } from "./public-event-fixture";

const format = createFormat(DEFAULT_PREFERENCES);
const american = createFormat({
  dateFormat: "mdy",
  timeFormat: "12h",
  weekStart: "sunday",
});

const NOW = new Date("2027-01-05T00:00:00Z");
const slots = [
  new Date("2027-01-09T02:00:00Z"),
  new Date("2027-01-09T02:30:00Z"),
  new Date("2027-01-09T23:00:00Z"),
];

describe("groupSlotsByDay", () => {
  it("groups the times by day in the zone shown", () => {
    expect(groupSlotsByDay(slots, "Asia/Singapore", format)).toEqual([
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
      groupSlotsByDay(slots, "Europe/London", format).map(
        ({ day, slots: found }) => [day, found.map(({ time }) => time)]
      )
    ).toEqual([["2027-01-09", ["02:00", "02:30", "23:00"]]]);
  });

  it("writes days and times in the format given, leaving the days themselves alone", () => {
    expect(
      groupSlotsByDay(slots.slice(0, 1), "Asia/Singapore", american)
    ).toEqual([
      {
        day: "2027-01-09",
        label: "Sat 01/09",
        slots: [{ time: "10:00 am", value: "2027-01-09T02:00:00.000Z" }],
      },
    ]);
  });
});

describe("rangesByDay", () => {
  const ranges = [
    {
      startsAt: new Date("2027-01-09T02:00:00Z"),
      endsAt: new Date("2027-01-09T03:00:00Z"),
    },
    {
      startsAt: new Date("2027-01-09T06:00:00Z"),
      endsAt: new Date("2027-01-09T06:30:00Z"),
    },
  ];

  it.each([
    {
      formatter: format,
      label: "Sat 09/01",
      times: "10:00–11:00, 14:00–14:30",
    },
    {
      formatter: american,
      label: "Sat 01/09",
      times: "10:00 am–11:00 am, 2:00 pm–2:30 pm",
    },
  ])(
    "reads the picks back as $label, $times",
    ({ formatter, label, times }) => {
      expect(rangesByDay(ranges, "Asia/Singapore", formatter)).toEqual([
        { day: "2027-01-09", label, times },
      ]);
    }
  );
});

describe("isTakingChoices", () => {
  it.each([
    ["an open event", publicEventFixture(), true],
    ["a closed event", publicEventFixture({ status: "closed" }), false],
  ])("is %s: %s", (_case, event, expected) => {
    expect(isTakingChoices(event, NOW)).toBe(expected);
  });

  describe.each(["immediate", "bulk"] as const)("in %s mode", (mode) => {
    it.each([
      ["with no deadline", null, true],
      ["before its deadline", "2027-01-05T00:00:01Z", true],
      ["at its deadline", "2027-01-05T00:00:00Z", false],
      ["past its deadline", "2027-01-04T00:00:00Z", false],
    ])(
      "says whether new bookings are taken %s, whatever booked guests can change",
      (_case, deadline, expected) => {
        const bulkDeadline = deadline === null ? null : new Date(deadline);

        for (const allowLateChanges of [undefined, false, true]) {
          const event = publicEventFixture({
            allowLateChanges,
            bulkDeadline,
            mode,
          });
          expect(isTakingChoices(event, NOW)).toBe(expected);
        }
      }
    );
  });
});
