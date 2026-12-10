import { useQueryClient } from "@tanstack/react-query";

import { orpc } from "@/utils/orpc";

export const useRefreshBooking = (): (() => Promise<void>) => {
  const queryClient = useQueryClient();

  return async () => {
    await queryClient.invalidateQueries({
      queryKey: orpc.guestBooking.getMine.key(),
    });
  };
};
