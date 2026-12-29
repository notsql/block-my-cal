import { Skeleton } from "@bmc/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { loadEarly } from "@/lib/load-early";
import { orpc } from "@/utils/orpc";

import { RoomsSection } from "./-components/rooms-section";

const RoomsPage = () => {
  const { eventId } = Route.useParams();
  const event = useQuery(orpc.event.get.queryOptions({ input: { eventId } }));
  const rooms = useQuery(orpc.room.list.queryOptions({ input: { eventId } }));

  if (event.data === undefined || rooms.data === undefined) {
    return <Skeleton className="h-64 md:m-8" />;
  }

  return (
    <RoomsSection
      event={event.data}
      requireRoom={event.data.requireRoom}
      rooms={rooms.data}
    />
  );
};

export const Route = createFileRoute("/_auth/events/$eventId/settings/rooms/")({
  loader: (visit) => {
    const { eventId } = visit.params;

    loadEarly(visit, orpc.room.list.queryOptions({ input: { eventId } }));
  },
  component: RoomsPage,
});
