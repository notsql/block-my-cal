import { EventStatus } from "@bmc/models/event";
import { Button } from "@bmc/ui/components/button";
import { Spinner } from "@bmc/ui/components/spinner";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { orpc } from "@/utils/orpc";

import type { EventDetail } from "./event-detail";

const LABEL: Record<EventStatus, string> = {
  [EventStatus.Draft]: "Open for bookings",
  [EventStatus.Open]: "Close bookings",
  [EventStatus.Closed]: "Reopen bookings",
};

export const StatusButton = ({ event }: { event: EventDetail }) => {
  const queryClient = useQueryClient();
  const refresh = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: orpc.event.get.key() }),
      queryClient.invalidateQueries({ queryKey: orpc.event.list.key() }),
    ]);
  };
  const openEvent = useMutation(
    orpc.event.open.mutationOptions({
      onSuccess: async () => {
        await refresh();
        toast.success("Taking bookings");
      },
      onError: (error) => {
        toast.error(error.message);
      },
    })
  );
  const closeEvent = useMutation(
    orpc.event.close.mutationOptions({
      onSuccess: async () => {
        await refresh();
        toast.success("Bookings closed");
      },
      onError: (error) => {
        toast.error(error.message);
      },
    })
  );
  const isOpen = event.status === EventStatus.Open;
  const pending = openEvent.isPending || closeEvent.isPending;

  const handleClick = () => {
    if (isOpen) {
      closeEvent.mutate({ eventId: event.id });
      return;
    }

    openEvent.mutate({ eventId: event.id });
  };

  return (
    <Button
      className="h-10 px-4"
      disabled={pending}
      onClick={handleClick}
      variant={isOpen ? "outline" : "default"}
    >
      {pending ? <Spinner /> : null}
      {LABEL[event.status]}
    </Button>
  );
};
