import { useQueryClient } from "@tanstack/react-query";

import { orpc } from "@/utils/orpc";

// Guests feed the list and the dashboard's counts.
export const useRefreshGuests = (): (() => Promise<void>) => {
  const queryClient = useQueryClient();

  return async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: orpc.guest.list.key() }),
      queryClient.invalidateQueries({ queryKey: orpc.event.dashboard.key() }),
    ]);
  };
};
