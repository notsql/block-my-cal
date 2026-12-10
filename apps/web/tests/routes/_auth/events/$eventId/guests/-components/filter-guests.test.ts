import { describe, expect, it } from "vitest";

import {
  filterGuests,
  statusCounts,
} from "@/routes/_auth/events/$eventId/guests/-components/filter-guests";

import { guestFixture } from "./guest-fixture";

const grace = guestFixture();
const alan = guestFixture({
  email: "alan@example.com",
  id: "gst_01jh0000000000000000000002",
  name: "Alan Turing",
  status: "sent",
});

describe("filterGuests", () => {
  it("matches a name or email, ignoring case and spaces around it", () => {
    expect(filterGuests([grace, alan], " TURING ", null)).toEqual([alan]);
    expect(filterGuests([grace, alan], "grace@", null)).toEqual([grace]);
  });

  it("keeps only guests with the chosen status", () => {
    expect(filterGuests([grace, alan], "", "sent")).toEqual([alan]);
  });
});

describe("statusCounts", () => {
  it("counts the guests in each status", () => {
    const counts = statusCounts([grace, alan, guestFixture()]);

    expect(counts.get("submitted")).toBe(2);
    expect(counts.get("sent")).toBe(1);
    expect(counts.get("accepted")).toBeUndefined();
  });
});
