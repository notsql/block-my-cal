import type { FormItemView } from "@bmc/models/form-item";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { editCache } from "@/lib/edit-cache";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import { applyMove } from "./form-moves";
import { useRefreshForm } from "./use-refresh-form";

// Shows a move at once, and undoes it if the server refuses.
export const useMoveItem = (
  eventId: string,
  onRefused: (itemId: string) => void
) => {
  const queryClient = useQueryClient();
  const refresh = useRefreshForm();

  return useMutation(
    orpc.form.move.mutationOptions({
      // Each move is judged against the ones before it, so they are sent in turn.
      scope: { id: `form-move-${eventId}` },
      onMutate: async ({ afterId, itemId }) =>
        await editCache<FormItemView[]>(
          queryClient,
          orpc.form.get.key({ input: { eventId } }),
          (items) => applyMove(items, itemId, afterId)
        ),
      onError: (error, { itemId }, undo) => {
        onRefused(itemId);
        undo?.();
        toast.error(errorMessage(error, "We couldn't move that."));
      },
      onSettled: async () => {
        const moving = queryClient.isMutating({
          mutationKey: orpc.form.move.mutationKey(),
        });

        // A fresh list would undo the moves still on their way.
        if (moving === 1) {
          await refresh();
        }
      },
    })
  );
};
