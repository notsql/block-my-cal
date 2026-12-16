import { describe, expect, it } from "vitest";

import { affectedMeetings } from "../../src/scheduling/repair";
import type { Snapshot } from "../../src/scheduling/types";
import { at, baseEvent, meeting, member, range, snapshot } from "./helpers";

const hostedBy = (id: string, memberId: string, from = "10:00") =>
  meeting(id, {
    ...range(from, from.replace(":00", ":30")),
    teamIds: ["tech"],
    hosts: [{ memberId, assignedAt: 0 }],
  });

const withMeetings = (values: Partial<Snapshot> = {}): Snapshot =>
  snapshot({
    teams: [{ id: "tech" }],
    members: [
      member("a", { teamIds: ["tech"], blocks: [range("09:00", "10:00")] }),
      member("b", { teamIds: ["tech"], blocks: [range("11:00", "12:00")] }),
    ],
    rooms: [{ id: "r1", blocks: [] }],
    meetings: [hostedBy("m1", "a"), hostedBy("m2", "b")],
    ...values,
  });

describe("affectedMeetings", () => {
  it("finds the member's meetings they can no longer host", () => {
    expect(
      affectedMeetings(withMeetings(), { memberId: "a" }, at("08:00"))
    ).toEqual(["m1"]);
  });

  it("leaves meetings that have started", () => {
    expect(
      affectedMeetings(withMeetings(), { memberId: "a" }, at("10:05"))
    ).toEqual([]);
  });

  it("finds a member's meetings outside their teams", () => {
    // A host on no team is in All, which serves every team, so this one is on another.
    const members = [member("a", { teamIds: ["design"] })];

    expect(
      affectedMeetings(
        withMeetings({
          teams: [{ id: "tech" }, { id: "design" }],
          members,
          meetings: [hostedBy("m1", "a")],
        }),
        { memberId: "a" },
        at("08:00")
      )
    ).toEqual(["m1"]);
  });

  it("finds the room's meetings it can no longer hold", () => {
    const inRoom = meeting("m3", {
      ...range("10:00", "10:30"),
      format: "in_person",
      roomId: "r1",
    });

    expect(
      affectedMeetings(
        withMeetings({ meetings: [inRoom] }),
        { roomId: "r1" },
        at("08:00")
      )
    ).toEqual(["m3"]);
  });

  it("finds meetings short of the hosts each team needs", () => {
    const event = { ...baseEvent, hostsPerTeam: 2 };
    const members = [
      member("a", { teamIds: ["tech"] }),
      member("b", { teamIds: ["tech"] }),
    ];

    expect(
      affectedMeetings(
        withMeetings({ event, members }),
        { teamsShort: true },
        at("08:00")
      )
    ).toEqual(["m1", "m2"]);
  });
});
