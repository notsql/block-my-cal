import { useQueryClient } from "@tanstack/react-query";

import { orpc } from "@/utils/orpc";

// Teams and members feed the list, the checklist and the dashboard alike.
export const useRefreshPeople = (): (() => Promise<void>) => {
  const queryClient = useQueryClient();

  return async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: orpc.team.list.key() }),
      queryClient.invalidateQueries({ queryKey: orpc.eventMember.list.key() }),
      queryClient.invalidateQueries({ queryKey: orpc.event.dashboard.key() }),
    ]);
  };
};
