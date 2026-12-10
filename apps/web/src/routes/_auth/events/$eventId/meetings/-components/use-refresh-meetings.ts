import { useQueryClient } from "@tanstack/react-query";

import { orpc } from "@/utils/orpc";

// A meeting's change moves its guests' statuses and the dashboard's counts too.
export const useRefreshMeetings = (): (() => Promise<void>) => {
  const queryClient = useQueryClient();

  return async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: orpc.meeting.list.key() }),
      queryClient.invalidateQueries({ queryKey: orpc.meeting.listMine.key() }),
      queryClient.invalidateQueries({ queryKey: orpc.guest.list.key() }),
      queryClient.invalidateQueries({ queryKey: orpc.event.dashboard.key() }),
    ]);
  };
};
