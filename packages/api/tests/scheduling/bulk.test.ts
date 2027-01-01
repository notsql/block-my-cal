import { describe, expect, it } from "vitest";

import type { BulkGuest } from "../../src/scheduling/bulk";
import { assignBulk } from "../../src/scheduling/bulk";
import type { EngineMember, Range } from "../../src/scheduling/types";
import { at, baseEvent, member, range, snapshot } from "./helpers";

const teams = [{ id: "tech" }];

// One host, so two guests at the same time cannot both be placed.
const oneHost = snapshot({
  teams,
  members: [member("a", { teamIds: ["tech"] })],
});

const guest = (id: string, ...times: Range[]): BulkGuest => ({
  id,
  teamIds: ["tech"],
  times,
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
      [
        guest("g1", range("10:00", "11:00")),
        guest("g2", range("10:00", "10:30")),
      ],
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
      [
        guest("g1", range("10:00", "10:30")),
        guest("g2", range("10:00", "10:30")),
      ],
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
      [
        guest("g2", range("10:00", "11:00")),
        guest("g1", range("09:00", "09:55"), range("10:00", "10:30")),
      ],
      { from: at("09:35"), newMeetingId: counter() }
    );

    expect(placedAt(result)).toEqual([
      { guestId: "g1", startsAt: at("10:00") },
      { guestId: "g2", startsAt: at("10:30") },
    ]);
  });

  it("puts a later guest into a group meeting drafted earlier in the run", () => {
    const result = assignBulk(
      snapshot({ ...oneHost, event: { ...baseEvent, groupCap: 2 } }),
      [
        guest("g1", range("10:00", "10:30")),
        guest("g2", range("10:00", "10:30")),
      ],
      { from: at("08:00"), newMeetingId: counter() }
    );

    expect(result.placed.map(({ meetingId }) => meetingId)).toEqual([
      "mtg_1",
      "mtg_1",
    ]);
    expect(result.placed[1]?.draft.meetingId).toBe("mtg_1");
  });

  it("leaves out a guest none of whose times can be met", () => {
    const result = assignBulk(oneHost, [guest("g1", range("18:00", "18:30"))], {
      from: at("08:00"),
      newMeetingId: counter(),
    });

    expect(result).toEqual({ placed: [], unplaced: ["g1"] });
  });

  it("weighs guests by how many minutes they could start in, not by their ranges", () => {
    const result = assignBulk(
      oneHost,
      [
        // Four starts, 12:00 to 12:15, against two.
        guest("g1", range("12:00", "12:45")),
        guest("g2", range("10:00", "10:30"), range("11:00", "11:30")),
      ],
      { from: at("08:00"), newMeetingId: counter() }
    );

    expect(result.placed.map(({ guestId }) => guestId)).toEqual(["g2", "g1"]);
  });

  it("fits interviews back to back in a block that starts off the old grid", () => {
    const result = assignBulk(
      snapshot({
        event: { ...baseEvent, slotMinutes: 45 },
        teams,
        members: [
          member("a", { teamIds: ["tech"], blocks: [range("09:10", "12:10")] }),
        ],
      }),
      ["g1", "g2", "g3", "g4", "g5"].map((id) =>
        guest(id, range("09:00", "13:00"))
      ),
      { from: at("08:00"), newMeetingId: counter() }
    );

    expect(placedAt(result)).toEqual([
      { guestId: "g1", startsAt: at("09:10") },
      { guestId: "g2", startsAt: at("09:55") },
      { guestId: "g3", startsAt: at("10:40") },
      { guestId: "g4", startsAt: at("11:25") },
    ]);
    expect(result.unplaced).toEqual(["g5"]);
  });

  // 14 days, 30 hosts on three teams and 200 guests, each with three ranges of 90 minutes.
  it("places a large event quickly, every meeting inside its host's and guest's times", () => {
    const MINUTE = 60_000;
    const days = Array.from({ length: 14 }, (_, day) => `2027-01-${11 + day}`);
    const teamIds = ["t0", "t1", "t2"];
    const hosts: EngineMember[] = Array.from({ length: 30 }, (_, number) =>
      member(`h${number}`, {
        teamIds: [`t${number % 3}`],
        blocks: days
          .filter((_day, index) => (index + number) % 2 === 0)
          .map((day) => range("09:10", "12:25", day)),
      })
    );
    const guests = Array.from({ length: 200 }, (_, index) => ({
      id: `g${index}`,
      teamIds: [`t${index % 3}`],
      times: [0, 4, 8].map((gap) => {
        const startsAt =
          at("09:00", days[(index + gap) % 14]) +
          ((index * 7) % 24) * 5 * MINUTE;

        return { startsAt, endsAt: startsAt + 90 * MINUTE };
      }),
    }));
    const inside = (ranges: Range[], held: Range) =>
      ranges.some(
        ({ startsAt, endsAt }) =>
          startsAt <= held.startsAt && held.endsAt <= endsAt
      );
    const started = performance.now();

    const { placed, unplaced } = assignBulk(
      snapshot({
        event: { ...baseEvent, slotMinutes: 40 },
        teams: teamIds.map((id) => ({ id })),
        members: hosts,
      }),
      guests,
      { from: at("00:00"), newMeetingId: counter() }
    );

    // Loose, so that a slow machine passes and a search of every start against all does not.
    expect(performance.now() - started).toBeLessThan(4000);
    expect(placed.length + unplaced.length).toBe(200);
    expect(placed.length).toBeGreaterThan(150);

    for (const [index, { draft, guestId }] of placed.entries()) {
      const host = hosts.find(({ id }) => id === draft.hostIds[0]);
      const chosen = guests.find(({ id }) => id === guestId);
      const clashes = placed
        .slice(index + 1)
        .filter(
          ({ draft: other }) =>
            other.hostIds[0] === draft.hostIds[0] &&
            other.startsAt < draft.endsAt &&
            draft.startsAt < other.endsAt
        );

      expect(draft.startsAt % (5 * MINUTE)).toBe(0);
      expect(draft.endsAt - draft.startsAt).toBe(40 * MINUTE);
      expect(inside(host?.blocks ?? [], draft)).toBe(true);
      expect(inside(chosen?.times ?? [], draft)).toBe(true);
      expect(clashes).toEqual([]);
    }
  });
});
