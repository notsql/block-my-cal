import { describe, expect, it } from "vitest";

import { assignImmediate, feasibleStarts } from "../../src/scheduling/assign";
import { checkMeeting } from "../../src/scheduling/check";
import { formPanel } from "../../src/scheduling/panel";
import { at, meeting, member, range, snapshot } from "./helpers";

// No teams chosen means the All team: hosts ticked into All, and hosts on no team.
const slot = range("10:00", "10:30");
const teams = [{ id: "tech" }];

describe("the All team", () => {
  it("forms a panel for no teams from hosts in All only", () => {
    const panel = formPanel(
      snapshot({
        teams,
        members: [
          member("a", { teamIds: ["tech"] }),
          member("b", { allTeams: true, teamIds: ["tech"] }),
        ],
      }),
      slot,
      []
    );

    expect(panel).toEqual(["b"]);
  });

  it("counts a host on no team as in All", () => {
    const panel = formPanel(
      snapshot({ teams, members: [member("a")] }),
      slot,
      []
    );

    expect(panel).toEqual(["a"]);
  });

  it("never puts a host only on a team on an All meeting", () => {
    const panel = formPanel(
      snapshot({ teams, members: [member("a", { teamIds: ["tech"] })] }),
      slot,
      []
    );

    expect(panel).toBeNull();
  });

  it("fills a team's seat from All when the team has no host free", () => {
    const panel = formPanel(
      snapshot({
        teams,
        members: [member("a", { teamIds: ["tech"], blocks: [] }), member("x")],
      }),
      slot,
      ["tech"]
    );

    expect(panel).toEqual(["x"]);
  });

  it("offers the times hosts in All are free when no team is chosen", () => {
    const starts = feasibleStarts(
      snapshot({
        teams,
        members: [
          member("a", { teamIds: ["tech"], blocks: [range("09:00", "09:30")] }),
          member("x", { blocks: [range("10:00", "10:30")] }),
        ],
      }),
      [],
      at("00:00")
    );

    expect(starts).toEqual([at("10:00")]);
  });

  it("drafts a meeting with no teams and a host from All", () => {
    const draft = assignImmediate(
      snapshot({ members: [member("x")] }),
      { teamIds: [], times: [slot] },
      at("00:00")
    );

    expect(draft).toMatchObject({
      meetingId: null,
      teamIds: [],
      teamSetKey: "",
      hostIds: ["x"],
    });
  });

  it("puts a second All guest into the open All meeting", () => {
    const open = meeting("m1", {
      ...slot,
      teamIds: [],
      hosts: [{ memberId: "x", assignedAt: 0 }],
    });
    const draft = assignImmediate(
      snapshot({
        event: { ...snapshot().event, groupCap: 2 },
        members: [member("x")],
        meetings: [open],
      }),
      { teamIds: [], times: [slot] },
      at("00:00")
    );

    expect(draft?.meetingId).toBe("m1");
  });

  it("raises no warning for an All meeting whose host is in All", () => {
    const check = checkMeeting(snapshot({ members: [member("x")] }), {
      ...slot,
      id: "m1",
      format: "online",
      hostIds: ["x"],
      roomId: null,
      teamIds: [],
    });

    expect(check).toEqual({ conflicts: [], warnings: [] });
  });

  it("warns when an All meeting has a host only on a team", () => {
    const check = checkMeeting(
      snapshot({ teams, members: [member("a", { teamIds: ["tech"] })] }),
      {
        ...slot,
        id: "m1",
        format: "online",
        hostIds: ["a"],
        roomId: null,
        teamIds: [],
      }
    );

    expect(check.warnings.map(({ kind }) => kind)).toEqual([
      "host_not_in_teams",
      "team_short",
    ]);
  });
});
