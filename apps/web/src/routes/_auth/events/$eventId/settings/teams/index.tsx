import { Skeleton } from "@bmc/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { loadEarly } from "@/lib/load-early";
import { orpc } from "@/utils/orpc";

import { TeamsSection } from "./-components/teams-section";

const TeamsPage = () => {
  const { eventId } = Route.useParams();
  const teams = useQuery(orpc.team.list.queryOptions({ input: { eventId } }));

  if (teams.data === undefined) {
    return <Skeleton className="h-64 md:m-8" />;
  }

  return <TeamsSection eventId={eventId} teams={teams.data} />;
};

export const Route = createFileRoute("/_auth/events/$eventId/settings/teams/")({
  loader: (visit) => {
    const { eventId } = visit.params;

    loadEarly(visit, orpc.team.list.queryOptions({ input: { eventId } }));
  },
  component: TeamsPage,
});
