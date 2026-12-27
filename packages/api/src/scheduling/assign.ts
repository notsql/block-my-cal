import { isDuringEvent } from "./event-bounds";
import { formPanel } from "./panel";
import { choosePlace } from "./rooms";
import { gridSlots, isGridStart, slotLength } from "./slots";
import {
  compareIds,
  indexOf,
  meetingCount,
  slotAndTeamsKey,
  teamSetKey,
} from "./snapshot-index";
import { servesAny, teamsOfKey } from "./teams";
import type { DraftMeeting, Range, Snapshot } from "./types";

interface Option {
  draft: DraftMeeting;
  load: number;
}

// An open group meeting at the slot with the same teams and space left. Joining it adds
// no load, so it always beats forming a new panel at the same slot.
const joinOption = (
  snapshot: Snapshot,
  slot: Range,
  key: string
): Option | null => {
  const sameSlotAndTeams =
    indexOf(snapshot).bySlotAndTeams.get(slotAndTeamsKey(slot.startsAt, key)) ??
    [];
  const open = sameSlotAndTeams
    .filter(
      (candidate) =>
        candidate.guestCount < snapshot.event.groupCap &&
        isDuringEvent(snapshot.event, candidate)
    )
    .sort((a, b) => compareIds(a.id, b.id));
  const [meeting] = open;

  if (!meeting) {
    return null;
  }

  return {
    load: 0,
    draft: {
      meetingId: meeting.id,
      startsAt: meeting.startsAt,
      endsAt: meeting.endsAt,
      teamIds: meeting.teamIds,
      teamSetKey: key,
      hostIds: meeting.hosts.map(({ memberId }) => memberId),
      format: meeting.format,
      roomId: meeting.roomId,
    },
  };
};

const newPanelOption = (
  snapshot: Snapshot,
  slot: Range,
  key: string
): Option | null => {
  if (!isDuringEvent(snapshot.event, slot)) {
    return null;
  }

  // The room is the cheaper check, so a slot with none free skips forming a panel.
  const place = choosePlace(snapshot, slot);

  if (!place) {
    return null;
  }

  const teamIds = teamsOfKey(key);
  const hostIds = formPanel(snapshot, slot, teamIds);

  if (!hostIds) {
    return null;
  }

  const load = hostIds.reduce(
    (total, id) => total + meetingCount(snapshot, id),
    0
  );

  return {
    load,
    draft: {
      meetingId: null,
      ...slot,
      teamIds,
      teamSetKey: key,
      hostIds,
      ...place,
    },
  };
};

// Whether a new meeting could be formed at the slot, without weighing its load.
const canFormPanel = (snapshot: Snapshot, slot: Range, key: string): boolean =>
  isDuringEvent(snapshot.event, slot) &&
  choosePlace(snapshot, slot) !== null &&
  formPanel(snapshot, slot, teamsOfKey(key)) !== null;

// Whether a guest choosing these teams could join a meeting or form a new one at the slot.
const canPlace = (snapshot: Snapshot, slot: Range, key: string): boolean =>
  joinOption(snapshot, slot, key) !== null || canFormPanel(snapshot, slot, key);

// The grid starts, from an instant on, where a guest choosing these teams could be placed
// now: joining an open group meeting or forming a new panel. Candidates come from the
// blocks of hosts serving a chosen team and from open meetings with the same teams.
export const feasibleStarts = (
  snapshot: Snapshot,
  teamIds: string[],
  from: number
): number[] => {
  const key = teamSetKey(teamIds);
  const length = slotLength(snapshot.event);
  const candidates = new Set<number>();

  for (const member of snapshot.members) {
    if (!servesAny(member, teamIds)) {
      continue;
    }

    for (const block of member.blocks) {
      if (block.endsAt <= from) {
        continue;
      }

      const within = {
        startsAt: Math.max(block.startsAt, from),
        endsAt: block.endsAt,
      };

      for (const { startsAt } of gridSlots(snapshot.event, within)) {
        candidates.add(startsAt);
      }
    }
  }

  for (const candidate of snapshot.meetings) {
    if (candidate.teamSetKey === key && candidate.startsAt >= from) {
      candidates.add(candidate.startsAt);
    }
  }

  return [...candidates]
    .sort((a, b) => a - b)
    .filter((startsAt) => {
      const slot = { startsAt, endsAt: startsAt + length };

      return canPlace(snapshot, slot, key);
    });
};

// Counts how many of the times a guest chose could still take them, as bulk mode weighs who
// is hardest to place. Guests often share teams and times, so each slot and team set is
// weighed once against the snapshot, which must not change while the counter is in use.
export const feasibilityCounter = (
  snapshot: Snapshot
): ((choice: { slotStarts: number[]; teamIds: string[] }) => number) => {
  const length = slotLength(snapshot.event);
  const known = new Map<string, boolean>();

  const feasible = (startsAt: number, key: string): boolean => {
    const memoKey = slotAndTeamsKey(startsAt, key);
    const found = known.get(memoKey);

    if (found !== undefined) {
      return found;
    }

    const result =
      isGridStart(snapshot.event, startsAt) &&
      canPlace(snapshot, { startsAt, endsAt: startsAt + length }, key);
    known.set(memoKey, result);

    return result;
  };

  return (choice) => {
    const key = teamSetKey(choice.teamIds);

    return [...new Set(choice.slotStarts)].filter((startsAt) =>
      feasible(startsAt, key)
    ).length;
  };
};

// Step 4: of the slots the guest chose, the one whose panel is least loaded, earliest on a
// tie, as a draft meeting; or null when none is feasible.
export const assignImmediate = (
  snapshot: Snapshot,
  choice: { slotStarts: number[]; teamIds: string[] }
): DraftMeeting | null => {
  const key = teamSetKey(choice.teamIds);
  const length = slotLength(snapshot.event);
  const starts = [...new Set(choice.slotStarts)].sort((a, b) => a - b);
  let best: Option | null = null;

  for (const startsAt of starts) {
    if (!isGridStart(snapshot.event, startsAt)) {
      continue;
    }

    const slot = { startsAt, endsAt: startsAt + length };

    const option =
      joinOption(snapshot, slot, key) ?? newPanelOption(snapshot, slot, key);

    if (option && (best === null || option.load < best.load)) {
      best = option;
    }
  }

  return best?.draft ?? null;
};
