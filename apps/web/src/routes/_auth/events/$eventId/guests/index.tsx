import { Skeleton } from "@bmc/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { orpc } from "@/utils/orpc";

import { GuestsSection } from "./-components/guests-section";

const GuestsPage = () => {
  const { eventId } = Route.useParams();
  const event = useQuery(orpc.event.get.queryOptions({ input: { eventId } }));
  const guests = useQuery(orpc.guest.list.queryOptions({ input: { eventId } }));
  const teams = useQuery(orpc.team.list.queryOptions({ input: { eventId } }));

  if (
    event.data === undefined ||
    guests.data === undefined ||
    teams.data === undefined
  ) {
    return <Skeleton className="h-64 w-full" />;
  }

  return (
    <GuestsSection event={event.data} guests={guests.data} teams={teams.data} />
  );
};

export const Route = createFileRoute("/_auth/events/$eventId/guests/")({
  component: GuestsPage,
});
