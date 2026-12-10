import { useQueryClient } from "@tanstack/react-query";

import { orpc } from "@/utils/orpc";

// Rooms feed the list and the dashboard's setup checks.
export const useRefreshRooms = (): (() => Promise<void>) => {
  const queryClient = useQueryClient();

  return async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: orpc.room.list.key() }),
      queryClient.invalidateQueries({ queryKey: orpc.event.dashboard.key() }),
    ]);
  };
};
