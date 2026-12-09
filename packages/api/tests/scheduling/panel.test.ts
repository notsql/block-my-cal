import { describe, expect, it } from "vitest";

import { formPanel } from "../../src/scheduling/panel";
import type { EngineMeeting } from "../../src/scheduling/types";
import { baseEvent, meeting, member, range, snapshot } from "./helpers";

const slot = range("10:00", "10:30");
const twoPerTeam = { ...baseEvent, hostsPerTeam: 2 };

// Earlier meetings that give hosts load without making them busy at the slot.
const pastMeeting = (
  id: string,
  memberId: string,
  assignedAt = 0
): EngineMeeting =>
  meeting(id, {
    ...range("09:00", "09:30"),
    hosts: [{ memberId, assignedAt }],
  });

describe("formPanel", () => {
  it("takes hostsPerTeam hosts from the team, least loaded first", () => {
    const panel = formPanel(
      snapshot({
        event: twoPerTeam,
        teams: [{ id: "tech" }],
        members: [
          member("a", { teamIds: ["tech"] }),
          member("b", { teamIds: ["tech"] }),
          member("c", { teamIds: ["tech"] }),
        ],
        meetings: [pastMeeting("m1", "a")],
      }),
      slot,
      ["tech"]
    );

    expect(panel).toEqual(["b", "c"]);
  });

  it("fails when a team cannot reach hostsPerTeam", () => {
    const panel = formPanel(
      snapshot({
        event: twoPerTeam,
        teams: [{ id: "tech" }],
        members: [member("a", { teamIds: ["tech"] })],
      }),
      slot,
      ["tech"]
    );

    expect(panel).toBeNull();
  });

  it("counts a host for every team they belong to", () => {
    const panel = formPanel(
      snapshot({
        teams: [{ id: "tech" }, { id: "design" }],
        members: [member("a", { teamIds: ["tech", "design"] })],
      }),
      slot,
      ["tech", "design"]
    );

    expect(panel).toEqual(["a"]);
  });

  it("fills the scarcest team first", () => {
    // Tech first would take a (least loaded) and then still need b for design.
    const panel = formPanel(
      snapshot({
        teams: [{ id: "tech" }, { id: "design" }],
        members: [
          member("a", { teamIds: ["tech"] }),
          member("b", { teamIds: ["tech", "design"] }),
        ],
        meetings: [pastMeeting("m1", "b"), pastMeeting("m2", "b")],
      }),
      slot,
      ["tech", "design"]
    );

    expect(panel).toEqual(["b"]);
  });

  it("uses an all-teams host only when the team's own hosts run out", () => {
    const teams = [{ id: "tech" }];
    const allRounder = member("x", { allTeams: true });

    const short = formPanel(
      snapshot({
        event: twoPerTeam,
        teams,
        members: [member("a", { teamIds: ["tech"] }), allRounder],
      }),
      slot,
      ["tech"]
    );
    const enough = formPanel(
      snapshot({
        event: twoPerTeam,
        teams,
        members: [
          member("a", { teamIds: ["tech"] }),
          member("b", { teamIds: ["tech"] }),
          allRounder,
        ],
        meetings: [pastMeeting("m1", "a"), pastMeeting("m2", "b")],
      }),
      slot,
      ["tech"]
    );

    expect(short).toEqual(["a", "x"]);
    expect(enough).toEqual(["a", "b"]);
  });

  it("breaks a tie on load by who was assigned least recently", () => {
    const panel = formPanel(
      snapshot({
        teams: [{ id: "tech" }],
        members: [
          member("a", { teamIds: ["tech"] }),
          member("b", { teamIds: ["tech"] }),
        ],
        meetings: [pastMeeting("m1", "a", 200), pastMeeting("m2", "b", 100)],
      }),
      slot,
      ["tech"]
    );

    expect(panel).toEqual(["b"]);
  });

  it("keeps the hosts it is given and tops up the rest", () => {
    const panel = formPanel(
      snapshot({
        event: twoPerTeam,
        teams: [{ id: "tech" }],
        members: [
          member("a", { teamIds: ["tech"] }),
          member("b", { teamIds: ["tech"] }),
          member("c", { teamIds: ["tech"] }),
        ],
      }),
      slot,
      ["tech"],
      ["c"]
    );

    expect(panel).toEqual(["c", "a"]);
  });
  it("prefers a host who covers more of the teams still short, to keep panels small", () => {
    const panel = formPanel(
      snapshot({
        teams: [{ id: "tech" }, { id: "design" }],
        members: [
          member("a", { teamIds: ["tech"] }),
          member("b", { teamIds: ["design"] }),
          member("c", { teamIds: ["tech", "design"] }),
        ],
        meetings: [pastMeeting("m1", "c")],
      }),
      slot,
      ["tech", "design"]
    );

    expect(panel).toEqual(["c"]);
  });
});
