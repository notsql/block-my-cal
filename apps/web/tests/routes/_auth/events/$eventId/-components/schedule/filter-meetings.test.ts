import { describe, expect, it } from "vitest";

import {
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

describe("meetingTime", () => {
  it("shows the start and end in the event's zone", () => {
    expect(meetingTime(draft, TZ)).toBe("10:00–10:30");
  });
});
