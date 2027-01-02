import { assignImmediate, feasibilityCounter } from "./assign";
import type { Run } from "./run";
import { startRun } from "./run";
import type { DraftMeeting, Range, Snapshot } from "./types";

export interface BulkGuest {
  id: string;
  teamIds: string[];
  times: Range[];
}

export interface BulkPlacement {
  draft: DraftMeeting;
  guestId: string;
  // The new meeting's id, or the one the guest joins.
  meetingId: string;
}

interface BulkOptions {
  from: number;
  newMeetingId: () => string;
}

interface BulkResult {
  placed: BulkPlacement[];
  unplaced: string[];
}

// Each pass costs about as much as the first, and all of them run inside one request.
const MAX_PASSES = 20;

// Places each guest in turn by step 4, against the drafts made before them.
const placeInOrder = (
  run: Run,
  guests: BulkGuest[],
  { from, newMeetingId }: BulkOptions
): BulkResult => {
  const placed: BulkPlacement[] = [];
  const unplaced: string[] = [];

  for (const guest of guests) {
    const draft = assignImmediate(run.snapshot, guest, from);

    if (!draft) {
      unplaced.push(guest.id);
      continue;
    }

    const meetingId = draft.meetingId ?? newMeetingId();
    run.record(draft, meetingId, from);
    placed.push({ draft, guestId: guest.id, meetingId });
  }

  return { placed, unplaced };
};

// Step 5: places the guests with the fewest feasible starts first, keeping the given order
// between equals. Feasibility is weighed once, against the snapshot the run starts from. While
// a guest who has a feasible start is left out, it starts again with those left out moved to
// the front, up to MAX_PASSES in all, and keeps the earliest pass that placed the most. That
// is not always as many as could be placed. `newMeetingId` names each new meeting, so a later
// guest can join it by id; the ids of passes not kept go unused.
export const assignBulk = (
  snapshot: Snapshot,
  guests: BulkGuest[],
  options: BulkOptions
): BulkResult => {
  const run = startRun(snapshot);
  // Counted on the run's copy before anything is recorded, so its index is built only once.
  const countFeasible = feasibilityCounter(run.snapshot, options.from);
  const choices = guests
    .map((guest) => ({ guest, feasible: countFeasible(guest) }))
    .sort((a, b) => a.feasible - b.feasible);
  const impossible = choices
    .filter(({ feasible }) => feasible === 0)
    .map(({ guest }) => guest.id);
  let order = choices
    .filter(({ feasible }) => feasible > 0)
    .map(({ guest }) => guest);
  let latest = placeInOrder(run, order, options);
  let best = latest;

  for (let pass = 1; pass < MAX_PASSES && best.unplaced.length > 0; pass += 1) {
    const leftOut = new Set(latest.unplaced);

    order = [
      ...order.filter(({ id }) => leftOut.has(id)),
      ...order.filter(({ id }) => !leftOut.has(id)),
    ];
    latest = placeInOrder(startRun(snapshot), order, options);

    if (latest.placed.length > best.placed.length) {
      best = latest;
    }
  }

  return {
    placed: best.placed,
    unplaced: [...impossible, ...best.unplaced],
  };
};
