import { describe, expect, it } from "vitest";

import { repairMeeting, repairMeetings } from "../../src/scheduling/repair";
import type { EngineMeeting, Snapshot } from "../../src/scheduling/types";
import { baseEvent, meeting, member, range, snapshot } from "./helpers";

const slot = range("10:00", "10:30");
const twoPerTeam = { ...baseEvent, hostsPerTeam: 2 };

const booked = (values: Partial<EngineMeeting> = {}): EngineMeeting =>
  meeting("m1", {
    ...slot,
    teamIds: ["tech"],
    hosts: [
      { memberId: "a", assignedAt: 0 },
      { memberId: "b", assignedAt: 0 },
    ],
    ...values,
  });

const withHosts = (values: Partial<Snapshot> = {}): Snapshot =>
  snapshot({
    event: twoPerTeam,
    teams: [{ id: "tech" }],
    members: [
      member("a", { teamIds: ["tech"] }),
      member("b", { teamIds: ["tech"] }),
      member("c", { teamIds: ["tech"] }),
    ],
    meetings: [booked()],
    ...values,
  });

describe("repairMeeting", () => {
  it("leaves a meeting that is still valid alone", () => {
    const repaired = repairMeeting(withHosts(), "m1");

    expect(repaired).toEqual({
      hostIds: ["a", "b"],
      roomId: null,
      changed: false,
    });
  });

  it("replaces a removed host and keeps the others", () => {
    const repaired = repairMeeting(
      withHosts({
        members: [
          member("a", { teamIds: ["tech"] }),
          member("b", { teamIds: ["tech"], status: "removed" }),
          member("c", { teamIds: ["tech"] }),
        ],
      }),
      "m1"
    );

    expect(repaired).toEqual({
      hostIds: ["a", "c"],
      roomId: null,
      changed: true,
    });
  });

  it("replaces a host whose availability was withdrawn", () => {
    const repaired = repairMeeting(
      withHosts({
        members: [
          member("a", { teamIds: ["tech"], blocks: [] }),
          member("b", { teamIds: ["tech"] }),
          member("c", { teamIds: ["tech"] }),
        ],
      }),
      "m1"
    );

    expect(repaired?.hostIds).toEqual(["b", "c"]);
  });

  it("tops up a panel after the event's hosts per team rises", () => {
    const repaired = repairMeeting(
      withHosts({ event: { ...twoPerTeam, hostsPerTeam: 3 } }),
      "m1"
    );

    expect(repaired?.hostIds).toEqual(["a", "b", "c"]);
  });

  it("needs attention when no host can fill the gap", () => {
    const repaired = repairMeeting(
      withHosts({
        members: [
          member("a", { teamIds: ["tech"] }),
          member("b", { teamIds: ["tech"], status: "removed" }),
        ],
      }),
      "m1"
    );

    expect(repaired).toBeNull();
  });

  it("needs attention for any change when auto-reassign is off", () => {
    const off = { ...twoPerTeam, autoReassign: false };

    const broken = repairMeeting(
      withHosts({
        event: off,
        members: [
          member("a", { teamIds: ["tech"] }),
          member("b", { teamIds: ["tech"], status: "removed" }),
          member("c", { teamIds: ["tech"] }),
        ],
      }),
      "m1"
    );
    const fine = repairMeeting(withHosts({ event: off }), "m1");

    expect(broken).toBeNull();
    expect(fine).toMatchObject({ changed: false });
  });

  describe("rooms", () => {
    const inPerson = { ...twoPerTeam, format: "in_person" as const };
    const roomA = { id: "room_a", blocks: [range("09:00", "17:00")] };
    const roomB = { id: "room_b", blocks: [range("09:00", "17:00")] };

    it("moves a meeting to another room when its room is withdrawn", () => {
      const repaired = repairMeeting(
        withHosts({
          event: inPerson,
          rooms: [{ id: "room_a", blocks: [] }, roomB],
          meetings: [booked({ format: "in_person", roomId: "room_a" })],
        }),
        "m1"
      );

      expect(repaired).toEqual({
        hostIds: ["a", "b"],
        roomId: "room_b",
        changed: true,
      });
    });

    it("keeps a room that is still free", () => {
      const repaired = repairMeeting(
        withHosts({
          event: inPerson,
          rooms: [roomB, roomA],
          meetings: [booked({ format: "in_person", roomId: "room_a" })],
        }),
        "m1"
      );

      expect(repaired).toMatchObject({ roomId: "room_a", changed: false });
    });

    it("needs attention when a required room cannot be replaced", () => {
      const repaired = repairMeeting(
        withHosts({
          event: { ...inPerson, requireRoom: true },
          rooms: [],
          meetings: [booked({ format: "in_person", roomId: "room_a" })],
        }),
        "m1"
      );

      expect(repaired).toBeNull();
    });

    it("leaves the room blank when none is free and none is required", () => {
      const repaired = repairMeeting(
        withHosts({
          event: inPerson,
          rooms: [],
          meetings: [booked({ format: "in_person", roomId: "room_a" })],
        }),
        "m1"
      );

      expect(repaired).toMatchObject({ roomId: null, changed: true });
    });
  });
});

describe("repairMeetings", () => {
  it("never gives one free host to two overlapping meetings", () => {
    const broken = (id: string): EngineMeeting =>
      meeting(id, {
        ...slot,
        teamIds: ["tech"],
        hosts: [{ memberId: "gone", assignedAt: 0 }],
      });

    const repairs = repairMeetings(
      snapshot({
        teams: [{ id: "tech" }],
        members: [
          member("gone", { teamIds: ["tech"], status: "removed" }),
          member("a", { teamIds: ["tech"] }),
          member("b", { teamIds: ["tech"] }),
        ],
        meetings: [broken("m2"), broken("m1")],
      }),
      ["m2", "m1"],
      1000
    );

    expect(repairs).toEqual([
      {
        meetingId: "m1",
        repair: { hostIds: ["a"], roomId: null, changed: true },
      },
      {
        meetingId: "m2",
        repair: { hostIds: ["b"], roomId: null, changed: true },
      },
    ]);
  });

  it("reports a meeting it cannot repair and carries on", () => {
    const repairs = repairMeetings(
      snapshot({
        teams: [{ id: "tech" }],
        members: [
          member("gone", { teamIds: ["tech"], status: "removed" }),
          member("a", { teamIds: ["tech"] }),
        ],
        meetings: [
          meeting("m1", {
            ...slot,
            teamIds: ["tech"],
            hosts: [{ memberId: "gone", assignedAt: 0 }],
          }),
          meeting("m2", {
            ...slot,
            teamIds: ["tech"],
            hosts: [{ memberId: "gone", assignedAt: 0 }],
          }),
        ],
      }),
      ["m1", "m2"],
      1000
    );

    expect(repairs).toEqual([
      {
        meetingId: "m1",
        repair: { hostIds: ["a"], roomId: null, changed: true },
      },
      { meetingId: "m2", repair: null },
    ]);
  });
});
