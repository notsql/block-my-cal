import { describe, expect, it } from "vitest";

import type { Member } from "@/routes/_auth/events/$eventId/-components/people-types";
import { swatchIndexes } from "@/routes/_auth/events/$eventId/-components/schedule/host-groups";

import { EVENT_ID, teams } from "./meeting-fixture";

const MECHANICAL = "team_01jh0000000000000000000001";

const member = (overrides: Partial<Member>): Member => ({
  allTeams: false,
  email: "member@example.com",
  eventId: EVENT_ID,
  id: "mbr_01jh0000000000000000000009",
  name: null,
  role: "host",
  status: "active",
  teamIds: [],
  userId: null,
  ...overrides,
});

describe("swatchIndexes", () => {
  it("colours a host listed or seated for a team in that team's hue", () => {
    expect(swatchIndexes(1, member({}), teams)).toEqual([1]);
  });

  it("colours a host in All with every team's hue", () => {
    expect(swatchIndexes(null, member({ allTeams: true }), teams)).toEqual([
      0, 1,
    ]);
  });

  it("colours a host on no team, who is in All, with every team's hue", () => {
    expect(swatchIndexes(null, member({}), teams)).toEqual([0, 1]);
  });

  it("colours a host from another team in their own team's hue", () => {
    expect(
      swatchIndexes(null, member({ teamIds: [MECHANICAL] }), teams)
    ).toEqual([0]);
  });
});
