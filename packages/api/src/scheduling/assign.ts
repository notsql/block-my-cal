import { formPanel } from "./panel";
import { choosePlace } from "./rooms";
import { isGridStart, slotLength } from "./slots";
import {
  compareIds,
  indexOf,
  meetingCount,
  slotAndTeamsKey,
  teamSetKey,
} from "./snapshot-index";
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
    .filter((candidate) => candidate.guestCount < snapshot.event.groupCap)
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
  const teamIds = key.split(",");
  const hostIds = formPanel(snapshot, slot, teamIds);

  if (!hostIds) {
    return null;
  }

  const place = choosePlace(snapshot, slot);

  if (!place) {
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
