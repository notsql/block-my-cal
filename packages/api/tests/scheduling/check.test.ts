import { describe, expect, it } from "vitest";

import type { ProposedMeeting } from "../../src/scheduling/check";
import { checkMeeting } from "../../src/scheduling/check";
import type { Snapshot } from "../../src/scheduling/types";
import { at, baseEvent, meeting, member, range, snapshot } from "./helpers";

const proposed = (values: Partial<ProposedMeeting> = {}): ProposedMeeting => ({
  id: "m1",
  ...range("10:00", "10:30"),
  format: "online",
  roomId: null,
  teamIds: ["tech"],
  hostIds: ["a"],
  ...values,
});

const withHosts = (values: Partial<Snapshot> = {}): Snapshot =>
  snapshot({
    teams: [{ id: "tech" }, { id: "design" }],
    members: [
      member("a", { teamIds: ["tech"] }),
      member("b", { teamIds: ["design"] }),
    ],
    rooms: [{ id: "r1", blocks: [range("09:00", "17:00")] }],
    ...values,
  });

describe("checkMeeting", () => {
  it("finds nothing wrong with a valid meeting", () => {
    expect(checkMeeting(withHosts(), proposed())).toEqual({
      conflicts: [],
      warnings: [],
    });
  });

  it("ignores the meeting's own place in the snapshot", () => {
    const own = meeting("m1", {
      ...range("10:00", "10:30"),
      hosts: [{ memberId: "a", assignedAt: 0 }],
    });

    expect(
      checkMeeting(withHosts({ meetings: [own] }), proposed()).conflicts
    ).toEqual([]);
  });

  it("refuses a host already in another meeting at that time", () => {
    const other = meeting("m2", {
      ...range("10:15", "10:45"),
      hosts: [{ memberId: "a", assignedAt: 0 }],
    });

    expect(
      checkMeeting(withHosts({ meetings: [other] }), proposed()).conflicts
    ).toEqual([{ kind: "host_busy", memberId: "a" }]);
  });

  it("refuses a host booked in another event at that time", () => {
    const busy = { usr_a: [range("10:00", "11:00")] };

    expect(checkMeeting(withHosts({ busy }), proposed()).conflicts).toEqual([
      { kind: "host_busy", memberId: "a" },
    ]);
  });

  it("refuses a room already in another meeting at that time", () => {
    const other = meeting("m2", {
      ...range("10:00", "10:30"),
      format: "in_person",
      roomId: "r1",
    });

    expect(
      checkMeeting(
        withHosts({ meetings: [other] }),
        proposed({ format: "in_person", roomId: "r1" })
      ).conflicts
    ).toEqual([{ kind: "room_busy", roomId: "r1" }]);
  });

  it("warns about a host outside their availability", () => {
    const members = [member("a", { teamIds: ["tech"], blocks: [] })];

    expect(checkMeeting(withHosts({ members }), proposed()).warnings).toEqual([
      { kind: "host_unavailable", memberId: "a" },
    ]);
  });

  it("warns about a host on none of the meeting's teams", () => {
    expect(
      checkMeeting(withHosts(), proposed({ hostIds: ["a", "b"] })).warnings
    ).toEqual([{ kind: "host_not_in_teams", memberId: "b" }]);
  });

  it("counts a host in All for every team", () => {
    const members = [member("a", { allTeams: true })];

    expect(checkMeeting(withHosts({ members }), proposed()).warnings).toEqual(
      []
    );
  });

  it("warns about a host who is no longer active", () => {
    const members = [
      member("a", { teamIds: ["tech"], status: "removed" }),
      member("c", { teamIds: ["tech"] }),
    ];

    expect(
      checkMeeting(withHosts({ members }), proposed({ hostIds: ["a", "c"] }))
        .warnings
    ).toEqual([{ kind: "host_inactive", memberId: "a" }]);
  });

  it("warns about a team below the hosts it needs", () => {
    const event = { ...baseEvent, hostsPerTeam: 2 };

    expect(checkMeeting(withHosts({ event }), proposed()).warnings).toEqual([
      { kind: "team_short", teamId: "tech" },
    ]);
  });

  it("warns about a room outside its availability", () => {
    const rooms = [{ id: "r1", blocks: [] }];

    expect(
      checkMeeting(
        withHosts({ rooms }),
        proposed({ format: "in_person", roomId: "r1" })
      ).warnings
    ).toEqual([{ kind: "room_unavailable", roomId: "r1" }]);
  });

  it("warns about an in-person meeting with no room when one is required", () => {
    const event = { ...baseEvent, requireRoom: true };

    expect(
      checkMeeting(withHosts({ event }), proposed({ format: "in_person" }))
        .warnings
    ).toEqual([{ kind: "room_missing" }]);
  });

  it("raises nothing about a time that is not a multiple of the length", () => {
    expect(
      checkMeeting(
        withHosts(),
        proposed({ startsAt: at("10:10"), endsAt: at("10:40") })
      )
    ).toEqual({ conflicts: [], warnings: [] });
  });
});
