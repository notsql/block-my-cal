import { MemberRole } from "@bmc/models/event-member";
import { Skeleton } from "@bmc/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { orpc } from "@/utils/orpc";

import { MeetingsSection } from "./-components/meetings-section";

// Organisers see every meeting; a host sees only the ones they are on.
const MeetingsPage = () => {
  const { eventId } = Route.useParams();
  const event = useQuery(orpc.event.get.queryOptions({ input: { eventId } }));
  const teams = useQuery(orpc.team.list.queryOptions({ input: { eventId } }));
  const isOrganiser = event.data?.role === MemberRole.Organiser;
  const all = useQuery({
    ...orpc.meeting.list.queryOptions({ input: { eventId } }),
    enabled: isOrganiser,
  });
  const mine = useQuery({
    ...orpc.meeting.listMine.queryOptions({ input: { eventId } }),
    enabled: event.data !== undefined && !isOrganiser,
  });
  const meetings = isOrganiser ? all.data : mine.data;

  if (
    event.data === undefined ||
    teams.data === undefined ||
    meetings === undefined
  ) {
    return <Skeleton className="h-64 w-full" />;
  }

  return (
    <MeetingsSection
      event={event.data}
      meetings={meetings}
      teams={teams.data}
    />
  );
};

export const Route = createFileRoute("/_auth/events/$eventId/meetings/")({
  component: MeetingsPage,
});
