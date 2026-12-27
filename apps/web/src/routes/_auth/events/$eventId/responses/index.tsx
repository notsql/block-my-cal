import { EventFormat } from "@bmc/models/event";
import { MemberRole } from "@bmc/models/event-member";
import { Skeleton } from "@bmc/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

import { orpc } from "@/utils/orpc";

import { ScheduleSection } from "../-components/schedule/schedule-section";
import { ScheduleView } from "../-components/schedule/schedule-view";

const searchSchema = z.object({
  view: z.enum(ScheduleView).optional().catch(undefined),
});

// Organisers see every meeting; a host only theirs.
const ResponsesPage = () => {
  const { eventId } = Route.useParams();
  const { view = ScheduleView.Table } = Route.useSearch();
  const navigate = Route.useNavigate();
  const event = useQuery(orpc.event.get.queryOptions({ input: { eventId } }));
  const teams = useQuery(orpc.team.list.queryOptions({ input: { eventId } }));
  const guests = useQuery(orpc.guest.list.queryOptions({ input: { eventId } }));
  const members = useQuery(
    orpc.eventMember.list.queryOptions({ input: { eventId } })
  );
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
  // Only organisers move meetings between rooms, and online events have none.
  const needsRooms = isOrganiser && event.data?.format !== EventFormat.Online;
  const rooms = useQuery({
    ...orpc.room.list.queryOptions({ input: { eventId } }),
    enabled: needsRooms,
  });

  const changeView = (next: ScheduleView) => {
    // The table is the default, so it keeps the plain URL.
    navigate({
      replace: true,
      search: { view: next === ScheduleView.Table ? undefined : next },
    });
  };

  if (
    event.data === undefined ||
    teams.data === undefined ||
    guests.data === undefined ||
    members.data === undefined ||
    meetings === undefined ||
    (needsRooms && rooms.data === undefined)
  ) {
    return <Skeleton className="h-64 w-full" />;
  }

  return (
    <ScheduleSection
      event={event.data}
      guests={guests.data}
      meetings={meetings}
      members={members.data}
      onViewChange={changeView}
      rooms={rooms.data ?? []}
      teams={teams.data}
      view={view}
    />
  );
};

export const Route = createFileRoute("/_auth/events/$eventId/responses/")({
  validateSearch: searchSchema,
  component: ResponsesPage,
});
