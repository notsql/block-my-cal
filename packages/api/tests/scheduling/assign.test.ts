import { describe, expect, it } from "vitest";

import { assignImmediate } from "../../src/scheduling/assign";
import type { Range, Snapshot } from "../../src/scheduling/types";
import { at, baseEvent, meeting, member, range, snapshot } from "./helpers";

const teams = [{ id: "tech" }];
const MIDNIGHT = at("00:00");

describe("assignImmediate", () => {
  it("drafts a meeting with a panel at a chosen slot", () => {
    const draft = assignImmediate(
      snapshot({ teams, members: [member("a", { teamIds: ["tech"] })] }),
      { teamIds: ["tech"], times: [range("10:00", "10:30")] },
      MIDNIGHT
    );

    expect(draft).toEqual({
      meetingId: null,
      ...range("10:00", "10:30"),
      teamIds: ["tech"],
      teamSetKey: "tech",
      hostIds: ["a"],
      format: "online",
      roomId: null,
    });
  });

  it("takes the slot whose panel is least loaded", () => {
    const draft = assignImmediate(
      snapshot({
        teams,
        members: [
          member("a", { teamIds: ["tech"], blocks: [range("10:00", "10:30")] }),
          member("b", { teamIds: ["tech"], blocks: [range("11:00", "11:30")] }),
        ],
        meetings: [
          meeting("m1", {
            ...range("09:00", "09:30"),
            hosts: [{ memberId: "a", assignedAt: 0 }],
          }),
        ],
      }),
      {
        teamIds: ["tech"],
        times: [range("10:00", "10:30"), range("11:00", "11:30")],
      },
      MIDNIGHT
    );

    expect(draft?.hostIds).toEqual(["b"]);
    expect(draft?.startsAt).toBe(at("11:00"));
  });

  it("takes the earliest slot on a tie", () => {
    const draft = assignImmediate(
      snapshot({ teams, members: [member("a", { teamIds: ["tech"] })] }),
      {
        teamIds: ["tech"],
        times: [range("10:00", "10:30"), range("11:00", "11:30")],
      },
      MIDNIGHT
    );

    expect(draft?.startsAt).toBe(at("10:00"));
  });

  it("joins an open group meeting with the same teams", () => {
    const draft = assignImmediate(
      snapshot({
        event: { ...baseEvent, groupCap: 3 },
        teams,
        members: [
          member("a", { teamIds: ["tech"] }),
          member("b", { teamIds: ["tech"] }),
        ],
        meetings: [
          meeting("m1", {
            ...range("10:00", "10:30"),
            teamIds: ["tech"],
            guestCount: 2,
            hosts: [{ memberId: "a", assignedAt: 0 }],
          }),
        ],
      }),
      { teamIds: ["tech"], times: [range("10:00", "10:30")] },
      MIDNIGHT
    );

    expect(draft).toMatchObject({ meetingId: "m1", hostIds: ["a"] });
  });

  it.each([
    ["is full", { guestCount: 3 }],
    ["has other teams", { teamIds: ["design"] }],
  ])("does not join a group meeting that %s", (_case, values) => {
    const draft = assignImmediate(
      snapshot({
        event: { ...baseEvent, groupCap: 3 },
        teams,
        members: [
          member("a", { teamIds: ["tech"] }),
          member("b", { teamIds: ["tech"] }),
        ],
        meetings: [
          meeting("m1", {
            ...range("10:00", "10:30"),
            teamIds: ["tech"],
            hosts: [{ memberId: "a", assignedAt: 0 }],
            ...values,
          }),
        ],
      }),
      { teamIds: ["tech"], times: [range("10:00", "10:30")] },
      MIDNIGHT
    );

    expect(draft).toMatchObject({ meetingId: null, hostIds: ["b"] });
  });

  it("treats hosts in draft meetings as busy", () => {
    const draft = assignImmediate(
      snapshot({
        teams,
        members: [member("a", { teamIds: ["tech"] })],
        meetings: [
          meeting("m1", {
            ...range("10:00", "10:30"),
            teamIds: ["design"],
            hosts: [{ memberId: "a", assignedAt: 0 }],
          }),
        ],
      }),
      { teamIds: ["tech"], times: [range("10:00", "10:30")] },
      MIDNIGHT
    );

    expect(draft).toBeNull();
  });

  it("fails a slot with no room when a room is required", () => {
    const draft = assignImmediate(
      snapshot({
        event: { ...baseEvent, format: "in_person", requireRoom: true },
        teams,
        members: [member("a", { teamIds: ["tech"] })],
      }),
      { teamIds: ["tech"], times: [range("10:00", "10:30")] },
      MIDNIGHT
    );

    expect(draft).toBeNull();
  });

  // Each case has one host on Tech, free as given, and hour-long interviews.
  describe("choosing the start inside a guest's range", () => {
    const hourly = { ...baseEvent, slotMinutes: 60 };
    const tech = (id: string, ...blocks: Range[]) =>
      member(id, { teamIds: ["tech"], blocks });
    const assign = (
      values: Partial<Snapshot>,
      times: Range[],
      from = MIDNIGHT
    ) =>
      assignImmediate(
        snapshot({ event: hourly, teams, ...values }),
        { teamIds: ["tech"], times },
        from
      );

    it("starts at 09:30 for a host free from 09:30 to 11:00", () => {
      const draft = assign({ members: [tech("a", range("09:30", "11:00"))] }, [
        range("09:00", "12:00"),
      ]);

      expect(draft).toMatchObject(range("09:30", "10:30"));
    });

    it("needs the whole interview inside one range and one block", () => {
      const members = [
        tech("a", range("09:00", "10:30"), range("10:45", "12:00")),
      ];

      expect(assign({ members }, [range("09:45", "11:30")])).toBeNull();
      expect(
        assign({ members }, [range("09:45", "10:30"), range("10:40", "11:30")])
      ).toBeNull();
    });

    it("breaks a tie by leaving the host no gap too short to use", () => {
      // 09:15 would strand 09:00 to 09:15; 10:00 leaves a whole hour before it.
      const draft = assign({ members: [tech("a", range("09:00", "12:00"))] }, [
        range("09:15", "11:00"),
      ]);

      expect(draft?.startsAt).toBe(at("10:00"));
    });

    it("counts the gaps left in the room as well", () => {
      const draft = assign(
        {
          event: { ...hourly, format: "in_person", requireRoom: true },
          members: [tech("a", range("08:00", "17:00"))],
          rooms: [{ id: "r1", blocks: [range("09:00", "12:00")] }],
        },
        [range("09:15", "11:00")]
      );

      expect(draft).toMatchObject({ startsAt: at("10:00"), roomId: "r1" });
    });

    it("prefers a less loaded host to an earlier or tidier start", () => {
      const draft = assign(
        {
          members: [
            tech("a", range("09:00", "12:00")),
            // Free only part way through the time the first host is.
            tech("b", range("10:10", "11:15")),
          ],
          meetings: [
            meeting("m1", {
              ...range("07:00", "08:00"),
              hosts: [{ memberId: "a", assignedAt: 0 }],
            }),
          ],
        },
        [range("09:00", "12:00")]
      );

      expect(draft).toMatchObject({ hostIds: ["b"], startsAt: at("10:10") });
    });

    it("joins the earliest open group meeting wholly inside the range first", () => {
      const open = (id: string, from: string, to: string) =>
        meeting(id, {
          ...range(from, to),
          teamIds: ["tech"],
          hosts: [{ memberId: "a", assignedAt: 0 }],
        });
      const values = {
        event: { ...hourly, groupCap: 2 },
        members: [
          tech("a", range("09:00", "17:00")),
          tech("b", range("09:00", "17:00")),
        ],
        meetings: [open("m2", "13:00", "14:00"), open("m1", "10:10", "11:10")],
      };

      expect(assign(values, [range("09:00", "15:00")])).toMatchObject({
        meetingId: "m1",
        ...range("10:10", "11:10"),
      });
      expect(assign(values, [range("10:15", "12:00")])).toMatchObject({
        meetingId: null,
        hostIds: ["b"],
      });
    });

    it("rounds up to five minutes from now and from a hand-placed meeting", () => {
      const event = baseEvent;
      const members = [tech("a", range("09:00", "17:00"))];
      const meetings = [
        meeting("m1", {
          ...range("09:30", "10:07"),
          hosts: [{ memberId: "a", assignedAt: 0 }],
        }),
      ];

      expect(
        assign({ event, members }, [range("09:00", "10:35")], at("10:03"))
          ?.startsAt
      ).toBe(at("10:05"));
      expect(
        assign({ event, members, meetings }, [range("10:00", "10:40")])
          ?.startsAt
      ).toBe(at("10:10"));
    });

    it("keeps clear of the host's meetings in other events", () => {
      const values = {
        event: baseEvent,
        members: [tech("a", range("09:00", "17:00"))],
        busy: { usr_a: [range("10:20", "10:50")] },
      };

      expect(assign(values, [range("10:00", "11:00")])).toBeNull();
      expect(assign(values, [range("10:00", "11:20")])?.startsAt).toBe(
        at("10:50")
      );
    });

    it("keeps inside the working hours and never crosses midnight", () => {
      const nextDay = "2027-01-12";
      const overnight = {
        startsAt: at("22:00"),
        endsAt: at("02:00", nextDay),
      };

      expect(
        assign(
          {
            event: { ...hourly, startTime: "09:30", endTime: "10:45" },
            members: [tech("a", range("08:00", "17:00"))],
          },
          [range("08:00", "17:00")]
        )?.startsAt
      ).toBe(at("09:30"));
      expect(
        assign({ members: [tech("a", overnight)] }, [
          { startsAt: at("23:15"), endsAt: at("00:45", nextDay) },
        ])
      ).toBeNull();
    });
  });
});
