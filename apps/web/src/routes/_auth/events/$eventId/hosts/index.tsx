import { Skeleton } from "@bmc/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { orpc } from "@/utils/orpc";

import { PeopleSection } from "./-components/people-section";

const HostsPage = () => {
  const { eventId } = Route.useParams();
  const { session } = Route.useRouteContext();
  const teams = useQuery(orpc.team.list.queryOptions({ input: { eventId } }));
  const members = useQuery(
    orpc.eventMember.list.queryOptions({ input: { eventId } })
  );

  if (teams.data === undefined || members.data === undefined) {
    return <Skeleton className="h-64 w-full" />;
  }

  return (
    <div>
      <PeopleSection
        eventId={eventId}
        members={members.data}
        teams={teams.data}
        userId={session.data?.user.id ?? ""}
      />
    </div>
  );
};

export const Route = createFileRoute("/_auth/events/$eventId/hosts/")({
  component: HostsPage,
});
