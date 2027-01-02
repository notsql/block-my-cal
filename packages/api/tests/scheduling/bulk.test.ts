import { describe, expect, it } from "vitest";

import type { BulkGuest } from "../../src/scheduling/bulk";
import { assignBulk } from "../../src/scheduling/bulk";
import type { EngineMember, Range, Snapshot } from "../../src/scheduling/types";
import { at, baseEvent, meeting, member, range, snapshot } from "./helpers";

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

// What must hold however guests are fitted in: each is accounted for once and met inside their
// own times, no host is in two meetings at once, and a guest only joins a meeting that exists.
const expectSound = (
  result: ReturnType<typeof assignBulk>,
  guests: BulkGuest[],
  from: Snapshot
) => {
  const { placed, unplaced } = result;
  const created = placed.filter(({ draft }) => draft.meetingId === null);
  const meetings = [
    ...from.meetings.map(({ id, startsAt, endsAt, hosts }) => ({
      id,
      startsAt,
      endsAt,
      hostIds: hosts.map(({ memberId }) => memberId),
    })),
    ...created.map(({ draft, meetingId }) => ({
      id: meetingId,
      startsAt: draft.startsAt,
      endsAt: draft.endsAt,
      hostIds: draft.hostIds,
    })),
  ];
  const byId = new Map(meetings.map((held) => [held.id, held]));

  expect(
    [...placed.map(({ guestId }) => guestId), ...unplaced].toSorted()
  ).toEqual(guests.map(({ id }) => id).toSorted());
  expect(byId.size).toBe(meetings.length);

  for (const { draft, guestId, meetingId } of placed) {
    const times = guests.find(({ id }) => id === guestId)?.times ?? [];

    expect(
      times.some(
        ({ startsAt, endsAt }) =>
          startsAt <= draft.startsAt && draft.endsAt <= endsAt
      )
    ).toBe(true);
    expect([null, meetingId]).toContain(draft.meetingId);
    expect(byId.get(meetingId)).toMatchObject({
      startsAt: draft.startsAt,
      endsAt: draft.endsAt,
      hostIds: draft.hostIds,
    });
  }

  for (const [index, held] of meetings.entries()) {
    expect(
      meetings
        .slice(index + 1)
        .filter(
          (other) =>
            other.hostIds.some((id) => held.hostIds.includes(id)) &&
            other.startsAt < held.endsAt &&
            held.startsAt < other.endsAt
        )
    ).toEqual([]);
  }
};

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

  it("fits interviews back to back in a block that starts at ten past", () => {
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

  describe("when a guest only fits if others are placed differently", () => {
    // Everyone fits only back to back from 10:10: g3, then g2, then g1.
    const tight = [
      guest("g1", range("11:00", "11:45")),
      guest("g2", range("10:15", "11:10")),
      guest("g3", range("10:10", "10:55")),
    ];

    it.each([
      { guests: tight },
      {
        guests: [
          guest("g1", range("10:05", "11:00")),
          guest("g2", range("10:30", "11:15")),
          guest("g3", range("11:00", "11:55")),
        ],
      },
    ])("places everyone (case %#)", ({ guests }) => {
      const result = assignBulk(oneHost, guests, {
        from: at("08:00"),
        newMeetingId: counter(),
      });

      expect(result.unplaced).toEqual([]);
      expectSound(result, guests, oneHost);
    });

    it("leaves out only the guest none of whose times can be met", () => {
      const guests = [...tight, guest("g4", range("18:00", "18:30"))];

      const result = assignBulk(oneHost, guests, {
        from: at("08:00"),
        newMeetingId: counter(),
      });

      expect(result.unplaced).toEqual(["g4"]);
      expectSound(result, guests, oneHost);
    });

    it("keeps guests who share a group meeting in one that exists, and the snapshot as it was", () => {
      const from = snapshot({
        ...oneHost,
        event: { ...baseEvent, groupCap: 2 },
        meetings: [
          meeting("existing", {
            ...range("14:00", "14:30"),
            teamIds: ["tech"],
            hosts: [{ memberId: "a", assignedAt: at("08:00") }],
          }),
        ],
      });
      const before = structuredClone(from);
      // g4 shares g1's meeting, g5 shares g3's, and g6 joins the one already there.
      const guests = [
        ...tight,
        guest("g4", range("11:00", "11:45")),
        guest("g5", range("10:10", "10:55")),
        guest("g6", range("14:00", "14:30")),
      ];

      const result = assignBulk(from, guests, {
        from: at("08:00"),
        newMeetingId: counter(),
      });

      const meetingOf = new Map(
        result.placed.map(({ guestId, meetingId }) => [guestId, meetingId])
      );
      expect(result.unplaced).toEqual([]);
      expect(meetingOf.get("g4")).toBe(meetingOf.get("g1"));
      expect(meetingOf.get("g5")).toBe(meetingOf.get("g3"));
      expect(meetingOf.get("g6")).toBe("existing");
      expectSound(result, guests, from);
      expect(from).toEqual(before);
    });
  });

  // 10 hosts with room for three interviews on each of seven days: 210 places for 300 guests.
  it("stays quick when many guests cannot fit", () => {
    const MINUTE = 60_000;
    const days = Array.from({ length: 14 }, (_, day) => `2027-01-${11 + day}`);
    const from = snapshot({
      event: { ...baseEvent, slotMinutes: 40 },
      teams,
      members: Array.from({ length: 10 }, (_, number) =>
        member(`h${number}`, {
          teamIds: ["tech"],
          blocks: days
            .filter((_day, index) => (index + number) % 2 === 0)
            .map((day) => range("09:10", "11:20", day)),
        })
      ),
    });
    const guests = Array.from({ length: 300 }, (_, index) =>
      guest(
        `g${index}`,
        ...[0, 5].map((gap) => {
          const startsAt =
            at("09:00", days[(index + gap) % 14]) +
            ((index * 7) % 12) * 5 * MINUTE;

          return { startsAt, endsAt: startsAt + 90 * MINUTE };
        })
      )
    );
    const started = performance.now();

    const result = assignBulk(from, guests, {
      from: at("00:00"),
      newMeetingId: counter(),
    });

    // Loose, so that a slow machine passes and an endless search for places does not.
    expect(performance.now() - started).toBeLessThan(4000);
    // How many a single pass in order of fewest feasible times places.
    expect(result.placed.length).toBeGreaterThanOrEqual(205);
    expectSound(result, guests, from);
  });
});
