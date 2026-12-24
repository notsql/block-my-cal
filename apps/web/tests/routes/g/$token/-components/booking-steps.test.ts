import { DEFAULT_PREFERENCES } from "@bmc/models/user";
import { describe, expect, it } from "vitest";

import { createFormat } from "@/lib/format";
import { whatHappensNext } from "@/routes/g/$token/-components/booking-steps";

import { publicEventFixture } from "../../../../components/booking/public-event-fixture";

const bulkEvent = publicEventFixture({
  mode: "bulk",
  bulkDeadline: new Date("2027-01-08T10:05:00Z"),
});

describe("whatHappensNext", () => {
  it.each([
    { preferences: DEFAULT_PREFERENCES, closes: "08/01/2027 18:05" },
    {
      preferences: {
        dateFormat: "mdy",
        timeFormat: "12h",
        weekStart: "sunday",
      } as const,
      closes: "01/08/2027 6:05 pm",
    },
  ])("says choices close on $closes", ({ closes, preferences }) => {
    expect(whatHappensNext(bulkEvent, createFormat(preferences))).toBe(
      `Times are matched after choices close on ${closes}, and we email you your meeting then.`
    );
  });
});
