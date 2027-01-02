import { describe, expect, it } from "vitest";

import { feasibleTimes } from "../../src/scheduling/assign";
import { at, baseEvent, meeting, member, range, snapshot } from "./helpers";

const teams = [{ id: "tech" }, { id: "design" }];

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

  it("finds nothing when a room is required and none is free", () => {
    const times = feasibleTimes(
      snapshot({
        event: { ...baseEvent, format: "in_person", requireRoom: true },
        teams,
        members: [member("a", { teamIds: ["tech"] })],
      }),
      ["tech"],
      at("00:00")
    );

    expect(times).toEqual([]);
  });

  it("finds nothing for a team the event does not have", () => {
    const times = feasibleTimes(
      snapshot({ teams, members: [member("a", { teamIds: ["tech"] })] }),
      ["sales"],
      at("00:00")
    );

    expect(times).toEqual([]);
  });
});
