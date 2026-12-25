import { describe, expect, it } from "vitest";

import type { Member } from "@/routes/_auth/events/$eventId/-components/people-types";
import {
  openSeats,
  scheduleRows,
  sortRows,
} from "@/routes/_auth/events/$eventId/-components/schedule/schedule-rows";

import { guestFixture } from "./guest-fixture";
import { EVENT_ID, meetingFixture } from "./meeting-fixture";

const HOST_ID = "mbr_01jh0000000000000000000001";

const host = (overrides: Partial<Member>): Member => ({
  allTeams: false,
  email: "host@example.com",
  eventId: EVENT_ID,
  id: HOST_ID,
  name: "Hedy Lamarr",
  role: "host",
  status: "active",
  teamIds: [],
  userId: null,
  ...overrides,
});

// A meeting with no teams is for the All team.
describe("openSeats", () => {
  it("counts an All meeting's seat as filled by a host in All", () => {
    expect(
      openSeats(meetingFixture({ teamIds: [] }), [host({ allTeams: true })], 1)
    ).toBe(0);
  });

  it("counts a host on no team as in All", () => {
    expect(openSeats(meetingFixture({ teamIds: [] }), [host({})], 1)).toBe(0);
  });

  it("leaves an All meeting's seat open with no host", () => {
    expect(openSeats(meetingFixture({ teamIds: [], hosts: [] }), [], 1)).toBe(
      1
    );
  });
});

// A guest invited by email only is listed by their email, so that is where they sort.
describe("a guest with no name", () => {
  const guests = [
    guestFixture({ id: "gst_1", name: "", email: "brian@example.com" }),
    guestFixture({ id: "gst_2", name: "Ada Lovelace" }),
    guestFixture({ id: "gst_3", name: "Grace Hopper" }),
  ];
  const idsOf = (rows: ReturnType<typeof scheduleRows>) =>
    rows.map(({ guest }) => guest.id);

  it("waits in line by their email", () => {
    expect(idsOf(scheduleRows(guests, [], true))).toEqual([
      "gst_2",
      "gst_1",
      "gst_3",
    ]);
  });

  it.each([
    ["ascending", ["gst_2", "gst_1", "gst_3"]],
    ["descending", ["gst_3", "gst_1", "gst_2"]],
  ] as const)("sorts by their email, %s", (direction, expected) => {
    const rows = guests.map((guest) => ({ guest, meeting: null }));

    expect(idsOf(sortRows(rows, { column: "guest", direction }))).toEqual(
      expected
    );
  });
});
