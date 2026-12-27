import { Skeleton } from "@bmc/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronLeftIcon } from "lucide-react";

import { BACK_LINK_CLASS } from "@/components/back-link-class";
import { orpc } from "@/utils/orpc";

import {
  keepView,
  viewSearchSchema,
} from "../../-components/schedule/schedule-view";
import { useMeetings } from "../../-components/schedule/use-meetings";
import { GuestResponse } from "./-components/guest-response";

const GuestPage = () => {
  const { eventId, guestId } = Route.useParams();
  const event = useQuery(orpc.event.get.queryOptions({ input: { eventId } }));
  const teams = useQuery(orpc.team.list.queryOptions({ input: { eventId } }));
  const guests = useQuery(orpc.guest.list.queryOptions({ input: { eventId } }));
  const meetings = useMeetings(eventId, event.data?.role);
  const isLoaded =
    event.data !== undefined &&
    teams.data !== undefined &&
    guests.data !== undefined &&
    meetings !== undefined;

  return (
    <div className="flex flex-col gap-4">
      <Link
        className={BACK_LINK_CLASS}
        params={{ eventId }}
        search={keepView}
        to="/events/$eventId/responses"
      >
        <ChevronLeftIcon aria-hidden="true" />
        Responses
      </Link>
      {isLoaded ? (
        <GuestResponse
          event={event.data}
          guestId={guestId}
          guests={guests.data}
          meetings={meetings}
          teams={teams.data}
        />
      ) : (
        <Skeleton className="h-64 w-full" />
      )}
    </div>
  );
};

export const Route = createFileRoute(
  "/_auth/events/$eventId/responses/$guestId/"
)({
  validateSearch: viewSearchSchema,
  component: GuestPage,
});
