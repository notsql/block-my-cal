import { Skeleton } from "@bmc/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";

import { loadEarly } from "@/lib/load-early";
import { orpc } from "@/utils/orpc";

import { RoomAvailability } from "./-components/room-availability";

const RoomPage = () => {
  const { eventId, roomId } = Route.useParams();
  const event = useQuery(orpc.event.get.queryOptions({ input: { eventId } }));
  const rooms = useQuery(orpc.room.list.queryOptions({ input: { eventId } }));
  const room = rooms.data?.find((candidate) => candidate.id === roomId);

  if (event.data === undefined || rooms.data === undefined) {
    return <Skeleton className="h-96 md:m-8" />;
  }

  if (room === undefined) {
    return (
      <p className="text-muted-foreground text-sm md:p-8">
        This room has been deleted.{" "}
        <Link
          className="text-foreground font-medium underline underline-offset-4"
          params={{ eventId }}
          to="/events/$eventId/settings/rooms"
        >
          Back to rooms
        </Link>
      </p>
    );
  }

  return <RoomAvailability event={event.data} room={room} />;
};

export const Route = createFileRoute(
  "/_auth/events/$eventId/settings/rooms/$roomId/"
)({
  loader: (visit) => {
    const { eventId, roomId } = visit.params;

    loadEarly(visit, orpc.room.list.queryOptions({ input: { eventId } }));
    loadEarly(
      visit,
      orpc.availabilityBlock.list.queryOptions({
        input: { eventId, owner: { roomId } },
      })
    );
  },
  component: RoomPage,
});
