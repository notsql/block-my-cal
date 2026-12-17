import { assignImmediate, feasibilityCounter } from "./assign";
import { startRun } from "./run";
import type { DraftMeeting, Snapshot } from "./types";

export interface BulkGuest {
  id: string;
  slotStarts: number[];
  teamIds: string[];
}

export interface BulkPlacement {
  draft: DraftMeeting;
  guestId: string;
  // The new meeting's id, or the one the guest joins.
  meetingId: string;
}

// Step 5: places the guests with the fewest feasible times first, keeping the given order
// between equals, each by step 4 against the drafts made before them. Feasibility is weighed
// once, against the snapshot the run starts from. `newMeetingId` names each new meeting, so a
// later guest can join it by id.
export const assignBulk = (
  snapshot: Snapshot,
  guests: BulkGuest[],
  options: { from: number; newMeetingId: () => string }
): { placed: BulkPlacement[]; unplaced: string[] } => {
  const run = startRun(snapshot);
  // Counted on the run's copy before anything is recorded, so its index is built only once.
  const countFeasible = feasibilityCounter(run.snapshot);
  const choices = guests.map((guest) => {
    const choice = {
      teamIds: guest.teamIds,
      slotStarts: guest.slotStarts.filter((start) => start >= options.from),
    };

    return {
      guestId: guest.id,
      choice,
      feasible: countFeasible(choice),
    };
  });
  const placed: BulkPlacement[] = [];
  const unplaced: string[] = [];

  choices.sort((a, b) => a.feasible - b.feasible);

  for (const { guestId, choice } of choices) {
    const draft = assignImmediate(run.snapshot, choice);

    if (!draft) {
      unplaced.push(guestId);
      continue;
    }

    const meetingId = draft.meetingId ?? options.newMeetingId();
    run.record(draft, meetingId, options.from);
    placed.push({ draft, guestId, meetingId });
  }

  return { placed, unplaced };
};
