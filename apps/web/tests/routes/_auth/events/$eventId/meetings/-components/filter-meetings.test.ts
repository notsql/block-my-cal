import { describe, expect, it } from "vitest";

import {
  filterCounts,
  filterMeetings,
  groupByDay,
  meetingTime,
  sendableIds,
} from "@/routes/_auth/events/$eventId/meetings/-components/filter-meetings";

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

describe("filterMeetings", () => {
  it.each([
    ["all", [draft, flagged, sent, cancelled]],
    ["attention", [flagged]],
    ["draft", [draft, flagged]],
    ["sent", [sent]],
    ["cancelled", [cancelled]],
  ] as const)("keeps the %s meetings", (filter, expected) => {
    expect(filterMeetings(meetings, filter)).toEqual(expected);
  });
});

describe("filterCounts", () => {
  it("counts the meetings under each filter", () => {
    expect(Object.fromEntries(filterCounts(meetings))).toEqual({
      all: 4,
      attention: 1,
      draft: 2,
      sent: 1,
      cancelled: 1,
    });
  });
});

describe("sendableIds", () => {
  it("is the drafts that need no attention", () => {
    expect(sendableIds(meetings)).toEqual([draft.id]);
  });
});

describe("groupByDay", () => {
  it("groups meetings by their day in the event's zone", () => {
    const late = meetingFixture({
      id: "mtg_01jh0000000000000000000005",
      startsAt: new Date("2027-01-09T16:30:00Z"),
      endsAt: new Date("2027-01-09T17:00:00Z"),
    });

    expect(
      groupByDay([draft, late, sent], TZ).map(({ day, meetings: found }) => [
        day,
        found.map(({ id }) => id),
      ])
    ).toEqual([
      ["2027-01-09", [draft.id]],
      ["2027-01-10", [late.id, sent.id]],
    ]);
  });
});

describe("meetingTime", () => {
  it("shows the start and end in the event's zone", () => {
    expect(meetingTime(draft, TZ)).toBe("10:00–10:30");
  });
});
