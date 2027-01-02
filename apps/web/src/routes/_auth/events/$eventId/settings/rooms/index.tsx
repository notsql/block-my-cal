import { Skeleton } from "@bmc/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { loadEarly } from "@/lib/load-early";
import { orpc } from "@/utils/orpc";

import { SettingsLoading } from "../-components/settings-loading";
import { roomsDescription } from "./-components/rooms-description";
import { RoomsSection } from "./-components/rooms-section";

const RoomsPage = () => {
  const { eventId } = Route.useParams();
  const event = useQuery(orpc.event.get.queryOptions({ input: { eventId } }));
  const rooms = useQuery(orpc.room.list.queryOptions({ input: { eventId } }));

  if (event.data === undefined) {
    return <Skeleton className="h-64 md:m-8" />;
  }

  if (rooms.data === undefined) {
    return (
      <SettingsLoading
        description={roomsDescription(event.data.requireRoom)}
        eventId={eventId}
        title="Rooms"
      />
    );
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
