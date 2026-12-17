import { describe, expect, it } from "vitest";

import type { BulkGuest } from "../../src/scheduling/bulk";
import { assignBulk } from "../../src/scheduling/bulk";
import { at, baseEvent, member, snapshot } from "./helpers";

const teams = [{ id: "tech" }];

// One host, so two guests at the same time cannot both be placed.
const oneHost = snapshot({
  teams,
  members: [member("a", { teamIds: ["tech"] })],
});

const guest = (id: string, times: string[]): BulkGuest => ({
  id,
  teamIds: ["tech"],
  slotStarts: times.map((time) => at(time)),
});

const counter = () => {
  let count = 0;

  return () => {
    count += 1;
    return `mtg_${count}`;
  };
};

const placedAt = (result: ReturnType<typeof assignBulk>) =>
  result.placed.map(({ guestId, draft }) => ({
    guestId,
    startsAt: draft.startsAt,
  }));

describe("assignBulk", () => {
  it("places the guest with fewer feasible times first", () => {
    const result = assignBulk(
      oneHost,
      [guest("g1", ["10:00", "10:30"]), guest("g2", ["10:00"])],
      { from: at("08:00"), newMeetingId: counter() }
    );

    expect(placedAt(result)).toEqual([
      { guestId: "g2", startsAt: at("10:00") },
      { guestId: "g1", startsAt: at("10:30") },
    ]);
    expect(result.unplaced).toEqual([]);
  });

  it("keeps the given order between guests with as many feasible times", () => {
    const result = assignBulk(
      oneHost,
      [guest("g1", ["10:00"]), guest("g2", ["10:00"])],
      { from: at("08:00"), newMeetingId: counter() }
    );

    expect(placedAt(result)).toEqual([
      { guestId: "g1", startsAt: at("10:00") },
    ]);
    expect(result.unplaced).toEqual(["g2"]);
  });

  it("counts only the times still to come", () => {
    const result = assignBulk(
      oneHost,
      [guest("g2", ["10:00", "10:30"]), guest("g1", ["09:00", "10:00"])],
      { from: at("09:30"), newMeetingId: counter() }
    );

    expect(placedAt(result)).toEqual([
      { guestId: "g1", startsAt: at("10:00") },
      { guestId: "g2", startsAt: at("10:30") },
    ]);
  });

  it("puts a later guest into a group meeting drafted earlier in the run", () => {
    const result = assignBulk(
      snapshot({ ...oneHost, event: { ...baseEvent, groupCap: 2 } }),
      [guest("g1", ["10:00"]), guest("g2", ["10:00"])],
      { from: at("08:00"), newMeetingId: counter() }
    );

    expect(result.placed.map(({ meetingId }) => meetingId)).toEqual([
      "mtg_1",
      "mtg_1",
    ]);
    expect(result.placed[1]?.draft.meetingId).toBe("mtg_1");
  });

  it("leaves out a guest none of whose times can be met", () => {
    const result = assignBulk(oneHost, [guest("g1", ["18:00"])], {
      from: at("08:00"),
      newMeetingId: counter(),
    });

    expect(result).toEqual({ placed: [], unplaced: ["g1"] });
  });
});
