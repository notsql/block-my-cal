import { useQueryClient } from "@tanstack/react-query";

import { orpc } from "@/utils/orpc";

export const useRefreshForm = (): (() => Promise<void>) => {
  const queryClient = useQueryClient();

  return async () => {
    await queryClient.invalidateQueries({ queryKey: orpc.form.get.key() });
  };
};
