import { describe, expect, it } from "vitest";

import { assignImmediate } from "../../src/scheduling/assign";
import { at, baseEvent, meeting, member, range, snapshot } from "./helpers";

const teams = [{ id: "tech" }];

describe("assignImmediate", () => {
  it("drafts a meeting with a panel at a chosen slot", () => {
    const draft = assignImmediate(
      snapshot({ teams, members: [member("a", { teamIds: ["tech"] })] }),
      { teamIds: ["tech"], slotStarts: [at("10:00")] }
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
      { teamIds: ["tech"], slotStarts: [at("10:00"), at("11:00")] }
    );

    expect(draft?.hostIds).toEqual(["b"]);
    expect(draft?.startsAt).toBe(at("11:00"));
  });

  it("takes the earliest slot on a tie", () => {
    const draft = assignImmediate(
      snapshot({ teams, members: [member("a", { teamIds: ["tech"] })] }),
      { teamIds: ["tech"], slotStarts: [at("11:00"), at("10:00")] }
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
      { teamIds: ["tech"], slotStarts: [at("10:00")] }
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
      { teamIds: ["tech"], slotStarts: [at("10:00")] }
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
      { teamIds: ["tech"], slotStarts: [at("10:00")] }
    );

    expect(draft).toBeNull();
  });

  it("ignores a start that is not on the grid", () => {
    const draft = assignImmediate(
      snapshot({ teams, members: [member("a", { teamIds: ["tech"] })] }),
      { teamIds: ["tech"], slotStarts: [at("10:10")] }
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
      { teamIds: ["tech"], slotStarts: [at("10:00")] }
    );

    expect(draft).toBeNull();
  });
});
