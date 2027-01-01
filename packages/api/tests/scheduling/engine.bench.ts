import { describe, test } from "vitest";

import { assignImmediate, feasibleStarts } from "../../src/scheduling/assign";
import { assignBulk } from "../../src/scheduling/bulk";
import { formPanel } from "../../src/scheduling/panel";
import { affectedMeetings, repairMeetings } from "../../src/scheduling/repair";
import { startRun } from "../../src/scheduling/run";
import { freeHosts, gridSlots } from "../../src/scheduling/slots";
import type { EngineMember, Range, Snapshot } from "../../src/scheduling/types";
import { baseEvent } from "./helpers";

// The design's sizing case: 300 guests, 40 hosts, 200 slots (10 days of 09:00-19:00 in
// 30-minute slots, in Singapore time), four teams, and hosts busy in other events too.
const DAYS = 10;
const HOSTS = 40;
const GUESTS = 300;
const TEAMS = ["t0", "t1", "t2", "t3"];
const SLOT_MS = 30 * 60_000;
const SLOTS_PER_DAY = 20;
const HOUR_MS = 60 * 60_000;

// 09:00 in Singapore (UTC+8) on day d of the event.
const dayStart = (day: number): number => Date.UTC(2027, 0, 11 + day, 1);

// A seeded generator, so every run benchmarks the same snapshot.
const random = (() => {
  let seed = 42;

  return (): number => {
    seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
    return seed / 2_147_483_648;
  };
})();

const pick = <T>(items: T[]): T => {
  const item = items[Math.floor(random() * items.length)];

  if (item === undefined) {
    throw new Error("Cannot pick from an empty list");
  }

  return item;
};

const members: EngineMember[] = Array.from({ length: HOSTS }, (_, i) => {
  const teamIds = [TEAMS[i % 4] ?? "t0"];

  if (i % 5 === 0) {
    teamIds.push(TEAMS[(i + 1) % 4] ?? "t0");
  }

  const blocks: Range[] = [];

  for (let day = 0; day < DAYS; day += 1) {
    if ((i + day) % 3 !== 0) {
      blocks.push({
        startsAt: dayStart(day),
        endsAt: dayStart(day) + 10 * HOUR_MS,
      });
    }
  }

  return {
    id: `mbr_${String(i).padStart(2, "0")}`,
    userId: `usr_${i}`,
    status: "active",
    teamIds,
    allTeams: i >= 36,
    blocks,
  };
});

const busy: Record<string, Range[]> = Object.fromEntries(
  members.map(({ userId }) => [
    userId,
    Array.from({ length: 20 }, () => {
      const startsAt =
        dayStart(Math.floor(random() * DAYS)) +
        Math.floor(random() * SLOTS_PER_DAY) * SLOT_MS;

      return { startsAt, endsAt: startsAt + SLOT_MS };
    }),
  ])
);

const empty: Snapshot = {
  event: {
    ...baseEvent,
    timeZone: "Asia/Singapore",
    groupCap: 2,
    hostsPerTeam: 2,
  },
  teams: TEAMS.map((id) => ({ id })),
  members,
  rooms: [],
  meetings: [],
  busy,
};

const guests = Array.from({ length: GUESTS }, (_guest, index) => ({
  id: `gst_${String(index).padStart(4, "0")}`,
  teamIds: random() < 0.3 ? [pick(TEAMS), pick(TEAMS)] : [pick(TEAMS)],
  // Five ranges of 90 minutes, on different days so that none overlap.
  times: Array.from({ length: 5 }, (_range, day) => {
    const startsAt =
      dayStart(day * 2) + Math.floor(random() * 100) * 5 * 60_000;

    return { startsAt, endsAt: startsAt + 3 * SLOT_MS };
  }),
}));

// Every guest in turn, each recorded into one run before the next: bulk mode's shape.
const assignAll = (): Snapshot => {
  // A fresh event object, so grid starts remembered by an earlier run are not reused.
  const run = startRun({ ...empty, event: { ...empty.event } });

  for (const [index, guest] of guests.entries()) {
    const draft = assignImmediate(run.snapshot, guest, 0);

    if (draft) {
      run.record(draft, `mtg_${String(index).padStart(4, "0")}`, index);
    }
  }

  return run.snapshot;
};

const loaded = assignAll();
const busiestSlot = { startsAt: dayStart(0), endsAt: dayStart(0) + SLOT_MS };
const removed = new Set(["mbr_00", "mbr_01", "mbr_02"]);
const afterRemoval: Snapshot = {
  ...loaded,
  members: loaded.members.map((member) =>
    removed.has(member.id) ? { ...member, status: "removed" } : member
  ),
};
const brokenMeetings = loaded.meetings
  .filter(({ hosts }) => hosts.some(({ memberId }) => removed.has(memberId)))
  .map(({ id }) => id);

const [firstGuest] = guests;

if (!firstGuest) {
  throw new Error("No guests to benchmark");
}

// Each case spreads the snapshot into a new object, so its index is rebuilt as it would be
// for a fresh request rather than reused from the last iteration.
describe(`engine at design size (${loaded.meetings.length} meetings)`, () => {
  test("step 1: cut every host's blocks into slots", async ({ bench }) => {
    await bench("gridSlots", () => {
      // A new event object per run, so each day's grid is built once, as in a request.
      const event = { ...empty.event };

      for (const member of members) {
        for (const block of member.blocks) {
          gridSlots(event, block);
        }
      }
    }).run();
  });

  test("freeHosts for one slot", async ({ bench }) => {
    await bench("freeHosts", () => {
      freeHosts({ ...loaded }, busiestSlot);
    }).run();
  });

  test("step 2: formPanel for two teams", async ({ bench }) => {
    await bench("formPanel", () => {
      formPanel({ ...loaded }, busiestSlot, ["t0", "t1"]);
    }).run();
  });

  test("step 4: assignImmediate for one guest", async ({ bench }) => {
    await bench("assignImmediate", () => {
      assignImmediate({ ...loaded }, firstGuest, 0);
    }).run();
  });

  test(`step 6: repairMeetings for ${brokenMeetings.length} meetings`, async ({
    bench,
  }) => {
    await bench("repairMeetings", () => {
      repairMeetings({ ...afterRemoval }, brokenMeetings, 0);
    }).run();
  });

  test("feasibleStarts for one guest's teams", async ({ bench }) => {
    await bench("feasibleStarts", () => {
      feasibleStarts({ ...loaded }, firstGuest.teamIds, 0);
    }).run();
  });

  test(`affectedMeetings across ${loaded.meetings.length} meetings`, async ({
    bench,
  }) => {
    await bench("affectedMeetings", () => {
      affectedMeetings({ ...afterRemoval }, { memberId: "mbr_00" }, 0);
    }).run();
  });

  test(`${GUESTS} guests in turn (bulk mode's shape)`, async ({ bench }) => {
    await bench("assignAll", () => {
      assignAll();
    }).run();
  });

  test(`step 5: assignBulk for ${GUESTS} guests`, async ({ bench }) => {
    await bench("assignBulk", () => {
      let count = 0;

      assignBulk({ ...empty, event: { ...empty.event } }, guests, {
        from: 0,
        newMeetingId: () => {
          count += 1;
          return `mtg_${count}`;
        },
      });
    }).run();
  });
});
