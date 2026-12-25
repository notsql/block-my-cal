import { EventStatus } from "@bmc/models/event";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { editCache } from "@/lib/edit-cache";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import type { EventListItem } from "../../-components/event-list-item";
import type { EventDetail } from "./event-detail";

const LABEL: Record<EventStatus, string> = {
  [EventStatus.Draft]: "Open for bookings",
  [EventStatus.Open]: "Close bookings",
  [EventStatus.Closed]: "Reopen bookings",
};

const TRY_AGAIN = "Something went wrong. Try again.";

export interface StatusAction {
  isOpen: boolean;
  label: string;
  pending: boolean;
  run: () => void;
}

// Opening, closing or reopening bookings.
export const useStatusAction = (event: EventDetail): StatusAction => {
  const queryClient = useQueryClient();
  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: orpc.event.get.key() }),
      queryClient.invalidateQueries({ queryKey: orpc.event.list.key() }),
    ]);
  };
  // The new status shows at once, here and on My events; the undo restores both.
  const showStatus = async (status: EventStatus): Promise<() => void> => {
    const undos = await Promise.all([
      editCache<EventDetail>(
        queryClient,
        orpc.event.get.key({ input: { eventId: event.id } }),
        (detail) => ({ ...detail, status })
      ),
      editCache<EventListItem[]>(queryClient, orpc.event.list.key(), (events) =>
        events.map((item) =>
          item.id === event.id ? { ...item, status } : item
        )
      ),
    ]);

    return () => {
      for (const undo of undos) {
        undo();
      }
    };
  };
  const openEvent = useMutation(
    orpc.event.open.mutationOptions({
      onMutate: async () => await showStatus(EventStatus.Open),
      onSuccess: () => {
        toast.success("Taking bookings");
      },
      onError: (error, _input, undo) => {
        undo?.();
        toast.error(errorMessage(error, TRY_AGAIN));
      },
      onSettled: refresh,
    })
  );
  const closeEvent = useMutation(
    orpc.event.close.mutationOptions({
      onMutate: async () => await showStatus(EventStatus.Closed),
      onSuccess: () => {
        toast.success("Bookings closed");
      },
      onError: (error, _input, undo) => {
        undo?.();
        toast.error(errorMessage(error, TRY_AGAIN));
      },
      onSettled: refresh,
    })
  );
  const isOpen = event.status === EventStatus.Open;
  const pending = openEvent.isPending || closeEvent.isPending;

  const run = () => {
    if (isOpen) {
      closeEvent.mutate({ eventId: event.id });
      return;
    }

    openEvent.mutate({ eventId: event.id });
  };

  return {
    isOpen,
    label: LABEL[event.status],
    pending,
    run,
  };
};
