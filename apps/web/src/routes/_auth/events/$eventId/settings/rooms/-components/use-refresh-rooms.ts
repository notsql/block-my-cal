import { useQueryClient } from "@tanstack/react-query";

import { orpc } from "@/utils/orpc";

export const useRefreshRooms = (): (() => Promise<void>) => {
  const queryClient = useQueryClient();

  return async () => {
    await queryClient.invalidateQueries({ queryKey: orpc.room.list.key() });
  };
};
