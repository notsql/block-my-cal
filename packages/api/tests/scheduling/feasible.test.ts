import { describe, expect, it } from "vitest";

import { feasibleStarts, feasibleTimes } from "../../src/scheduling/assign";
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

describe("feasibleTimes", () => {
  const event = { ...baseEvent, slotMinutes: 60 };
  const tech = member("a", {
    teamIds: ["tech"],
    blocks: [range("09:30", "12:00")],
  });

  it("covers every interview that could be held, from now rounded up", () => {
    const values = snapshot({ event, teams, members: [tech] });

    expect(feasibleTimes(values, ["tech"], at("00:00"))).toEqual([
      range("09:30", "12:00"),
    ]);
    expect(feasibleTimes(values, ["tech"], at("09:42"))).toEqual([
      range("09:45", "12:00"),
    ]);
  });

  it("leaves out booked time, and gaps too short for an interview", () => {
    const times = feasibleTimes(
      snapshot({
        event,
        teams,
        members: [tech],
        meetings: [
          meeting("m1", {
            ...range("10:15", "10:40"),
            hosts: [{ memberId: "a", assignedAt: 0 }],
          }),
        ],
      }),
      ["tech"],
      at("00:00")
    );

    expect(times).toEqual([range("10:40", "12:00")]);
  });

  it("covers only the time hosts of every chosen team share, in the working hours", () => {
    const times = feasibleTimes(
      snapshot({
        event: { ...event, startTime: "10:10", endTime: "17:00" },
        teams,
        members: [
          tech,
          member("b", {
            teamIds: ["design"],
            blocks: [range("09:00", "11:20")],
          }),
        ],
      }),
      ["tech", "design"],
      at("00:00")
    );

    expect(times).toEqual([range("10:10", "11:20")]);
  });

  it("includes an open group meeting with the same teams", () => {
    const times = feasibleTimes(
      snapshot({
        event: { ...event, groupCap: 2 },
        teams,
        members: [
          member("a", {
            teamIds: ["tech"],
            blocks: [range("09:10", "10:10")],
          }),
        ],
        meetings: [
          meeting("m1", {
            ...range("09:10", "10:10"),
            teamIds: ["tech"],
            hosts: [{ memberId: "a", assignedAt: 0 }],
          }),
        ],
      }),
      ["tech"],
      at("00:00")
    );

    expect(times).toEqual([range("09:10", "10:10")]);
  });

  // In New York the clocks go from 02:00 to 03:00 on 14/03/2027, so 01:00 to 04:00 lasts two
  // hours, and back from 02:00 to 01:00 on 07/11/2027, so 00:30 to 02:30 lasts three.
  it.each([
    ["forward", "2027-03-14", "01:00", "04:00", "06:00", "08:00"],
    ["back", "2027-11-07", "00:30", "02:30", "04:30", "07:30"],
  ])(
    "follows the working hours on the day the clocks go %s",
    (_case, day, startTime, endTime, from, to) => {
      const times = feasibleTimes(
        snapshot({
          event: {
            ...event,
            timeZone: "America/New_York",
            startsOn: day,
            endsOn: day,
            startTime,
            endTime,
          },
          teams,
          members: [
            member("a", {
              teamIds: ["tech"],
              blocks: [range("04:00", "15:00", day)],
            }),
          ],
        }),
        ["tech"],
        at("00:00", day)
      );

      expect(times).toEqual([range(from, to, day)]);
    }
  );
});
