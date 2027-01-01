import { DEFAULT_PREFERENCES } from "@bmc/models/user";
import { describe, expect, it } from "vitest";

import { isTakingChoices, rangesByDay } from "@/components/booking/slot-days";
import { createFormat } from "@/lib/format";

import { publicEventFixture } from "./public-event-fixture";

const format = createFormat(DEFAULT_PREFERENCES);
const american = createFormat({
  dateFormat: "mdy",
  timeFormat: "12h",
  weekStart: "sunday",
});

const NOW = new Date("2027-01-05T00:00:00Z");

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

        for (const allowLateChanges of [false, true]) {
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
