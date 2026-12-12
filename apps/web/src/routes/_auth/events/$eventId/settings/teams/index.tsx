import { Skeleton } from "@bmc/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { orpc } from "@/utils/orpc";

import { TeamsSection } from "./-components/teams-section";

const TeamsPage = () => {
  const { eventId } = Route.useParams();
  const teams = useQuery(orpc.team.list.queryOptions({ input: { eventId } }));

  if (teams.data === undefined) {
    return <Skeleton className="h-64 w-full" />;
  }

  return (
    <div>
      <TeamsSection eventId={eventId} teams={teams.data} />
    </div>
  );
};

export const Route = createFileRoute("/_auth/events/$eventId/settings/teams/")({
  component: TeamsPage,
});
