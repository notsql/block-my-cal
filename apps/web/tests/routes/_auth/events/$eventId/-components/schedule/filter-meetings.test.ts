import { DEFAULT_PREFERENCES } from "@bmc/models/user";
import { describe, expect, it } from "vitest";

import { createFormat } from "@/lib/format";
import {
  meetingDay,
  meetingName,
  meetingTime,
  sendableIds,
} from "@/routes/_auth/events/$eventId/-components/schedule/filter-meetings";

import { meetingFixture } from "./meeting-fixture";

const TZ = "Asia/Singapore";

const draft = meetingFixture();
const flagged = meetingFixture({
  id: "mtg_01jh0000000000000000000002",
  needsAttention: true,
});
const sent = meetingFixture({
  id: "mtg_01jh0000000000000000000003",
  status: "sent",
  startsAt: new Date("2027-01-10T01:00:00Z"),
  endsAt: new Date("2027-01-10T01:30:00Z"),
});
const cancelled = meetingFixture({
  id: "mtg_01jh0000000000000000000004",
  needsAttention: true,
  status: "cancelled",
});
const meetings = [draft, flagged, sent, cancelled];

describe("sendableIds", () => {
  it("is the drafts that need no attention", () => {
    expect(sendableIds(meetings)).toEqual([draft.id]);
  });
});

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
