import type { MeetingStatus } from "@bmc/models/meeting";
import { useQueryClient } from "@tanstack/react-query";

import { editCache } from "@/lib/edit-cache";
import { orpc } from "@/utils/orpc";

import type { Meeting } from "./meeting-types";

// Shows meetings in their new status before the server answers, in every list of the
// event's meetings; returns the undo.
export const useShowMeetingStatus = (): ((
  eventId: string,
  meetingIds: string[],
  status: MeetingStatus
) => Promise<() => void>) => {
  const queryClient = useQueryClient();

  return async (eventId, meetingIds, status) => {
    const change = (meetings: Meeting[]): Meeting[] =>
      meetings.map((meeting) =>
        meetingIds.includes(meeting.id) ? { ...meeting, status } : meeting
      );
    const undos = await Promise.all([
      editCache(
        queryClient,
        orpc.meeting.list.key({ input: { eventId } }),
        change
      ),
      editCache(
        queryClient,
        orpc.meeting.listMine.key({ input: { eventId } }),
        change
      ),
    ]);

    return () => {
      for (const undo of undos) {
        undo();
      }
    };
  };
};
