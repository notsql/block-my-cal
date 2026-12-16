import { EventStatus } from "@bmc/models/event";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { editCache } from "@/lib/edit-cache";
import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import type { EventListItem } from "../../-components/event-list-item";
import type { EventDetail } from "./event-detail";
import { useSetupGaps } from "./use-setup-gaps";

const LABEL: Record<EventStatus, string> = {
  [EventStatus.Draft]: "Open for bookings",
  [EventStatus.Open]: "Close bookings",
  [EventStatus.Closed]: "Reopen bookings",
};

const TRY_AGAIN = "Something went wrong. Try again.";

export interface StatusAction {
  confirm: {
    gaps: string[];
    onOpenAnyway: () => void;
    onOpenChange: (open: boolean) => void;
    open: boolean;
  };
  disabled: boolean;
  isOpen: boolean;
  label: string;
  pending: boolean;
  run: () => void;
}

// Opening, closing or reopening bookings; a draft with setup gaps asks first.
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
  const isDraft = event.status === EventStatus.Draft;
  const gaps = useSetupGaps(event.id, isDraft);
  const [confirming, setConfirming] = useState(false);
  const pending = openEvent.isPending || closeEvent.isPending;

  const openNow = () => {
    openEvent.mutate({ eventId: event.id });
  };
  const run = () => {
    if (isOpen) {
      closeEvent.mutate({ eventId: event.id });
      return;
    }

    if (isDraft && gaps !== undefined && gaps.length > 0) {
      setConfirming(true);
      return;
    }

    openNow();
  };

  return {
    confirm: {
      gaps: gaps ?? [],
      onOpenAnyway: openNow,
      onOpenChange: setConfirming,
      open: confirming,
    },
    disabled: pending || (isDraft && gaps === undefined),
    isOpen,
    label: LABEL[event.status],
    pending,
    run,
  };
};
