import { useQueryClient } from "@tanstack/react-query";

import { orpc } from "@/utils/orpc";

// A room's free time decides which meetings could move into it.
export const useRefreshRoomHours = (): (() => Promise<void>) => {
  const queryClient = useQueryClient();

  return async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: orpc.availabilityBlock.list.key(),
      }),
      queryClient.invalidateQueries({
        queryKey: orpc.meetingEdit.options.key(),
      }),
    ]);
  };
};
