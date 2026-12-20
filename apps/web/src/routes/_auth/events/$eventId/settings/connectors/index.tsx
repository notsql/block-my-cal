import { Skeleton } from "@bmc/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { orpc } from "@/utils/orpc";

import { ConnectorsSection } from "./-components/connectors-section";

const ConnectorsPage = () => {
  const { eventId } = Route.useParams();
  const { data: event } = useQuery(
    orpc.event.get.queryOptions({ input: { eventId } })
  );

  if (event === undefined) {
    return <Skeleton className="h-64 w-full" />;
  }

  return <ConnectorsSection event={event} />;
};

export const Route = createFileRoute(
  "/_auth/events/$eventId/settings/connectors/"
)({
  component: ConnectorsPage,
});
