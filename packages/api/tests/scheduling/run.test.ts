import { describe, expect, it } from "vitest";

import { assignImmediate } from "../../src/scheduling/assign";
import { startRun } from "../../src/scheduling/run";
import { at, baseEvent, meeting, member, range, snapshot } from "./helpers";

const choice = { teamIds: ["tech"], times: [range("10:00", "10:30")] };

describe("startRun", () => {
  it("treats the hosts of a recorded meeting as busy for the next guest", () => {
    const run = startRun(
      snapshot({
        teams: [{ id: "tech" }],
        members: [
          member("a", { teamIds: ["tech"] }),
          member("b", { teamIds: ["tech"] }),
        ],
      })
    );

    const first = assignImmediate(run.snapshot, choice, at("00:00"));
    if (first) {
      run.record(first, "mtg_1", 1);
    }
    const second = assignImmediate(run.snapshot, choice, at("00:00"));

    expect(first?.hostIds).toEqual(["a"]);
    expect(second?.hostIds).toEqual(["b"]);
  });

  it("fills a group meeting up to the cap, then starts another", () => {
    const run = startRun(
      snapshot({
        event: { ...baseEvent, groupCap: 2 },
        teams: [{ id: "tech" }],
        members: [
          member("a", { teamIds: ["tech"] }),
          member("b", { teamIds: ["tech"] }),
        ],
      })
    );

    const drafts = ["mtg_1", "mtg_2", "mtg_3"].map((id, index) => {
      const draft = assignImmediate(run.snapshot, choice, at("00:00"));

      if (draft) {
        run.record(draft, id, index);
      }

      return draft;
    });

    expect(drafts.map((draft) => draft?.meetingId)).toEqual([
      null,
      "mtg_1",
      null,
    ]);
    expect(drafts[2]?.hostIds).toEqual(["b"]);
  });

  it("leaves the snapshot it started from untouched", () => {
    const original = snapshot({
      event: { ...baseEvent, groupCap: 2 },
      teams: [{ id: "tech" }],
      members: [member("a", { teamIds: ["tech"] })],
      meetings: [
        meeting("m1", {
          startsAt: at("10:00"),
          endsAt: at("10:30"),
          teamIds: ["tech"],
          hosts: [{ memberId: "a", assignedAt: 0 }],
        }),
      ],
    });
    const run = startRun(original);

    const joined = assignImmediate(run.snapshot, choice, at("00:00"));
    if (joined) {
      run.record(joined, "unused", 1);
    }

    expect(joined?.meetingId).toBe("m1");
    expect(original.meetings).toHaveLength(1);
    expect(original.meetings[0]?.guestCount).toBe(1);
    expect(run.snapshot.meetings[0]?.guestCount).toBe(2);
  });
});
