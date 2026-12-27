import { useQueryClient } from "@tanstack/react-query";

import { orpc } from "@/utils/orpc";

// For when a refusal shows that the organiser has changed the event since it was loaded.
export const useRefetchEvent = (slug: string): (() => Promise<void>) => {
  const queryClient = useQueryClient();

  return async () => {
    await queryClient.invalidateQueries({
      queryKey: orpc.event.getPublic.key({ input: { slug } }),
    });
  };
};
