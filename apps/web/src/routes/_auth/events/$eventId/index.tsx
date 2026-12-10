import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { orpc } from "@/utils/orpc";

import { EventOverview } from "./-components/event-overview";

const OverviewPage = () => {
  const { eventId } = Route.useParams();
  const { data: event } = useQuery(
    orpc.event.get.queryOptions({ input: { eventId } })
  );

  if (event === undefined) {
    return null;
  }

  return <EventOverview event={event} />;
};

export const Route = createFileRoute("/_auth/events/$eventId/")({
  component: OverviewPage,
});
