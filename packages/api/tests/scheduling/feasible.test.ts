import { describe, expect, it } from "vitest";

import { feasibleStarts } from "../../src/scheduling/assign";
import { at, baseEvent, meeting, member, range, snapshot } from "./helpers";

const teams = [{ id: "tech" }, { id: "design" }];

describe("feasibleStarts", () => {
  it("lists every grid start where a panel can be formed, from the given instant", () => {
    const starts = feasibleStarts(
      snapshot({
        teams,
        members: [
          member("a", {
            teamIds: ["tech"],
            blocks: [range("09:00", "10:30")],
          }),
        ],
      }),
      ["tech"],
      at("09:15")
    );

    expect(starts).toEqual([at("09:30"), at("10:00")]);
  });

  it("leaves out starts where the only host is already booked", () => {
    const starts = feasibleStarts(
      snapshot({
        teams,
        members: [
          member("a", {
            teamIds: ["tech"],
            blocks: [range("09:00", "10:00")],
          }),
        ],
        meetings: [
          meeting("m1", {
            ...range("09:00", "09:30"),
            teamIds: ["design"],
            hosts: [{ memberId: "a", assignedAt: 0 }],
          }),
        ],
      }),
      ["tech"],
      at("00:00")
    );

    expect(starts).toEqual([at("09:30")]);
  });

  it("keeps a start where an open group meeting with the same teams can be joined", () => {
    const starts = feasibleStarts(
      snapshot({
        event: { ...baseEvent, groupCap: 2 },
        teams,
        members: [
          member("a", {
            teamIds: ["tech"],
            blocks: [range("09:00", "09:30")],
          }),
        ],
        meetings: [
          meeting("m1", {
            ...range("09:00", "09:30"),
            teamIds: ["tech"],
            hosts: [{ memberId: "a", assignedAt: 0 }],
          }),
        ],
      }),
      ["tech"],
      at("00:00")
    );

    expect(starts).toEqual([at("09:00")]);
  });

  it("needs every chosen team covered", () => {
    const starts = feasibleStarts(
      snapshot({
        teams,
        members: [
          member("a", {
            teamIds: ["tech"],
            blocks: [range("09:00", "10:00")],
          }),
          member("b", {
            teamIds: ["design"],
            blocks: [range("09:30", "10:30")],
          }),
        ],
      }),
      ["tech", "design"],
      at("00:00")
    );

    expect(starts).toEqual([at("09:30")]);
  });

  it("finds nothing when a room is required and none is free", () => {
    const starts = feasibleStarts(
      snapshot({
        event: { ...baseEvent, format: "in_person", requireRoom: true },
        teams,
        members: [member("a", { teamIds: ["tech"] })],
      }),
      ["tech"],
      at("00:00")
    );

    expect(starts).toEqual([]);
  });

  it("finds nothing for a team the event does not have", () => {
    const starts = feasibleStarts(
      snapshot({ teams, members: [member("a", { teamIds: ["tech"] })] }),
      ["sales"],
      at("00:00")
    );

    expect(starts).toEqual([]);
  });
});
