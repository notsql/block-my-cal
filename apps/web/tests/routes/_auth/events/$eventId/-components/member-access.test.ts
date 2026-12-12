import { describe, expect, it } from "vitest";

import { canRemoveMember } from "@/routes/_auth/events/$eventId/-components/member-access";
import type { Member } from "@/routes/_auth/events/$eventId/-components/people-types";

const member = (overrides: Partial<Member>): Member => ({
  allTeams: false,
  email: "ada@example.com",
  eventId: "evt_1",
  id: "mbr_1",
  name: "Ada Lovelace",
  role: "organiser",
  status: "active",
  teamIds: [],
  userId: "usr_1",
  ...overrides,
});

describe("canRemoveMember", () => {
  it("keeps the last active organiser", () => {
    const only = member({});

    expect(
      canRemoveMember([only, member({ id: "mbr_2", role: "host" })], only)
    ).toBe(false);
  });

  it("lets one of two organisers go", () => {
    const first = member({});

    expect(canRemoveMember([first, member({ id: "mbr_2" })], first)).toBe(true);
  });

  it("does not count an invited organiser who has not joined", () => {
    const active = member({});

    expect(
      canRemoveMember(
        [active, member({ id: "mbr_2", status: "invited" })],
        active
      )
    ).toBe(false);
  });

  it("lets hosts and invitations go", () => {
    const host = member({ id: "mbr_2", role: "host" });

    expect(canRemoveMember([member({}), host], host)).toBe(true);
  });
});
