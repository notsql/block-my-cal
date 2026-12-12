import { useQueryClient } from "@tanstack/react-query";

import { orpc } from "@/utils/orpc";

// Guests and meetings share the schedule, and a removed guest leaves their meeting.
export const useRefreshGuests = (): (() => Promise<void>) => {
  const queryClient = useQueryClient();

  return async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: orpc.guest.list.key() }),
      queryClient.invalidateQueries({ queryKey: orpc.meeting.list.key() }),
      queryClient.invalidateQueries({ queryKey: orpc.meeting.listMine.key() }),
    ]);
  };
};
