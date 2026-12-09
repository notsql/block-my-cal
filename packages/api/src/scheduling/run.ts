import { addToIndex, indexOf } from "./snapshot-index";
import type { DraftMeeting, EngineMeeting, Snapshot } from "./types";

export interface Run {
  // Records a draft the caller has accepted, so later assignments see it as busy.
  record: (draft: DraftMeeting, meetingId: string, assignedAt: number) => void;
  snapshot: Snapshot;
}

// Starts a run of many assignments against one event, as bulk mode makes them. The run owns
// a copy of the snapshot and updates it and its index in place as each draft is recorded,
// instead of building a new snapshot and index per guest. The snapshot it started from is
// never changed.
export const startRun = (from: Snapshot): Run => {
  const snapshot: Snapshot = {
    ...from,
    meetings: from.meetings.map((meeting) => ({
      ...meeting,
      hosts: [...meeting.hosts],
    })),
  };
  const index = indexOf(snapshot);
  const byId = new Map(
    snapshot.meetings.map((meeting) => [meeting.id, meeting])
  );

  const record = (
    draft: DraftMeeting,
    meetingId: string,
    assignedAt: number
  ): void => {
    if (draft.meetingId !== null) {
      const joined = byId.get(draft.meetingId);

      if (!joined) {
        throw new Error(
          `[scheduling] Meeting ${draft.meetingId} is not in this run`
        );
      }

      joined.guestCount += 1;
      return;
    }

    const added: EngineMeeting = {
      id: meetingId,
      startsAt: draft.startsAt,
      endsAt: draft.endsAt,
      teamIds: draft.teamIds,
      teamSetKey: draft.teamSetKey,
      roomId: draft.roomId,
      format: draft.format,
      guestCount: 1,
      hosts: draft.hostIds.map((memberId) => ({ memberId, assignedAt })),
    };

    snapshot.meetings.push(added);
    byId.set(meetingId, added);
    addToIndex(index, added);
  };

  return { snapshot, record };
};
