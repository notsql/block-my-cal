import { describe, expect, it } from "vitest";

import { availableStarts, meetingOptions } from "../../src/scheduling/options";
import type {
  EngineMeeting,
  Range,
  Snapshot,
} from "../../src/scheduling/types";
import { at, baseEvent, meeting, member, range, snapshot } from "./helpers";

const booked = (values: Partial<EngineMeeting> = {}): EngineMeeting =>
  meeting("m1", {
    ...range("10:00", "10:30"),
    teamIds: ["tech"],
    hosts: [{ memberId: "a", assignedAt: 0 }],
    ...values,
  });

const withHosts = (values: Partial<Snapshot> = {}): Snapshot =>
  snapshot({
    teams: [{ id: "tech" }],
    members: [
      member("a", { teamIds: ["tech"] }),
      member("b", { teamIds: ["tech"] }),
    ],
    meetings: [booked()],
    ...values,
  });

const optionsOf = (
  values: Partial<Snapshot> = {},
  chosen: Range[] = [],
  from = at("00:00")
) => meetingOptions(withHosts(values), new Map([["m1", chosen]]), from)[0];

describe("meetingOptions", () => {
  it("offers the chosen times where a panel can be formed, earliest first", () => {
    const options = optionsOf(
      {
        members: [
          member("a", { teamIds: ["tech"], blocks: [range("09:00", "12:00")] }),
        ],
      },
      [
        range("09:00", "09:30"),
        range("11:00", "11:30"),
        range("13:00", "13:30"),
      ]
    );

    expect(options?.startsAts).toEqual([at("09:00"), at("11:00")]);
  });

  it("does not count the meeting's own hosts as busy with it", () => {
    const options = optionsOf(
      { members: [member("a", { teamIds: ["tech"] })] },
      [range("10:00", "10:30")]
    );

    expect(options).toEqual({
      meetingId: "m1",
      startsAts: [at("10:00")],
      hostIds: ["a"],
      roomIds: [],
    });
  });

  it("offers the first start of each window still to come, then each quarter hour", () => {
    const options = optionsOf(
      {},
      [range("09:00", "10:40"), range("12:05", "13:00")],
      at("09:47")
    );

    expect(options?.startsAts).toEqual([
      at("09:50"),
      at("10:00"),
      at("12:05"),
      at("12:15"),
      at("12:30"),
    ]);
  });

  it("keeps the meeting's own length, whatever the event's is now", () => {
    const options = optionsOf({ meetings: [booked(range("10:00", "11:00"))] }, [
      range("12:00", "13:15"),
    ]);

    expect(options?.startsAts).toEqual([at("12:00"), at("12:15")]);
  });

  it("drops a time when the hosts are in another meeting then", () => {
    const options = optionsOf(
      {
        meetings: [
          booked(),
          meeting("m2", {
            ...range("11:00", "11:30"),
            hosts: [
              { memberId: "a", assignedAt: 0 },
              { memberId: "b", assignedAt: 0 },
            ],
          }),
        ],
      },
      [range("11:00", "11:30"), range("12:00", "12:30")]
    );

    expect(options?.startsAts).toEqual([at("12:00")]);
  });

  it("lists the hosts on the meeting's teams free at its time", () => {
    const options = optionsOf({
      members: [
        member("a", { teamIds: ["tech"] }),
        member("b", { teamIds: ["tech"], blocks: [] }),
        member("c", { teamIds: ["tech"] }),
        member("d", { teamIds: ["design"] }),
        member("e", { allTeams: true }),
      ],
    });

    expect(options?.hostIds).toEqual(["a", "c", "e"]);
  });

  it("lists the rooms free at the meeting's time, and drops times with none when one is required", () => {
    const options = optionsOf(
      {
        event: { ...baseEvent, format: "in_person", requireRoom: true },
        rooms: [
          { id: "r1", blocks: [range("09:00", "17:00")] },
          { id: "r2", blocks: [range("09:00", "17:00")] },
        ],
        meetings: [
          booked({ format: "in_person", roomId: "r1" }),
          meeting("m2", {
            ...range("10:00", "10:30"),
            format: "in_person",
            roomId: "r2",
          }),
          meeting("m3", {
            ...range("11:00", "11:30"),
            format: "in_person",
            roomId: "r1",
          }),
          meeting("m4", {
            ...range("11:00", "11:30"),
            format: "in_person",
            roomId: "r2",
          }),
        ],
      },
      [range("11:00", "11:30"), range("12:00", "12:30")]
    );

    expect(options).toMatchObject({
      startsAts: [at("12:00")],
      roomIds: ["r1"],
    });
  });

  it("lists no rooms for an online meeting", () => {
    const options = optionsOf({
      rooms: [{ id: "r1", blocks: [range("09:00", "17:00")] }],
    });

    expect(options?.roomIds).toEqual([]);
  });
});

describe("availableStarts", () => {
  it("lists the first start and every quarter hour of each window where the meeting could be held, its own time included", () => {
    const starts = availableStarts(
      withHosts({
        members: [
          member("a", { teamIds: ["tech"], blocks: [range("09:00", "11:00")] }),
          member("b", { teamIds: ["tech"], blocks: [range("10:30", "12:00")] }),
          member("c", {
            teamIds: ["design"],
            blocks: [range("13:00", "14:00")],
          }),
        ],
        meetings: [
          booked(),
          meeting("m2", {
            ...range("11:00", "11:30"),
            hosts: [{ memberId: "b", assignedAt: 0 }],
          }),
        ],
      }),
      "m1",
      at("09:32")
    );

    expect(starts).toEqual([
      at("09:35"),
      at("09:45"),
      at("10:00"),
      at("10:15"),
      at("10:30"),
      at("11:30"),
    ]);
  });

  it("leaves out times outside the event's working hours, but not the meeting's own", () => {
    const starts = availableStarts(
      withHosts({
        event: { ...baseEvent, startTime: "10:00", endTime: "12:00" },
        meetings: [booked(range("16:00", "16:30"))],
      }),
      "m1",
      at("00:00")
    );

    expect(starts).toEqual([
      at("10:00"),
      at("10:15"),
      at("10:30"),
      at("10:45"),
      at("11:00"),
      at("11:15"),
      at("11:30"),
      at("16:00"),
    ]);
  });

  it("leaves out times with no free room when one is required", () => {
    const starts = availableStarts(
      withHosts({
        event: { ...baseEvent, format: "in_person", requireRoom: true },
        members: [
          member("a", { teamIds: ["tech"], blocks: [range("09:00", "10:30")] }),
        ],
        rooms: [{ id: "r1", blocks: [range("10:00", "17:00")] }],
        meetings: [booked({ format: "in_person", roomId: "r1" })],
      }),
      "m1",
      at("00:00")
    );

    expect(starts).toEqual([at("10:00")]);
  });
});
