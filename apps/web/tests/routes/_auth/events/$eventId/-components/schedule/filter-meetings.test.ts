import { DEFAULT_PREFERENCES } from "@bmc/models/user";
import { describe, expect, it } from "vitest";

import { createFormat } from "@/lib/format";
import {
  meetingDay,
  meetingName,
  meetingTime,
} from "@/routes/_auth/events/$eventId/-components/schedule/filter-meetings";

import { meetingFixture } from "./meeting-fixture";

const TZ = "Asia/Singapore";

const draft = meetingFixture();

const format = createFormat(DEFAULT_PREFERENCES);
const american = createFormat({
  dateFormat: "mdy",
  timeFormat: "12h",
  weekStart: "sunday",
});

describe("a meeting's day, time and name", () => {
  it("are in the event's zone", () => {
    expect(meetingDay(draft, TZ, format)).toBe("Sat 09/01");
    expect(meetingTime(draft, TZ, format)).toBe("10:00–10:30");
    expect(meetingName(draft, TZ, format)).toBe("Sat 09/01 10:00–10:30");
  });

  it("are in the format given", () => {
    expect(meetingDay(draft, TZ, american)).toBe("Sat 01/09");
    expect(meetingTime(draft, TZ, american)).toBe("10:00 am–10:30 am");
    expect(meetingName(draft, TZ, american)).toBe(
      "Sat 01/09 10:00 am–10:30 am"
    );
  });
});
