import { MemberRole } from "@bmc/models/event-member";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronLeftIcon } from "lucide-react";

import { BACK_LINK_CLASS } from "@/components/back-link-class";
import { SheetCard } from "@/components/sheet-card";
import { orpc } from "@/utils/orpc";
import { loadResponses } from "../../-components/schedule/load-responses";
import {
  DEFAULT_SORT,
  scheduleRows,
  sortRows,
} from "../../-components/schedule/schedule-rows";
import {
  keepView,
  viewSearchSchema,
} from "../../-components/schedule/schedule-view";
import { useMeetings } from "../../-components/schedule/use-meetings";
import { GuestNav } from "./-components/guest-nav";
import { GuestResponse } from "./-components/guest-response";
import { ResponseLoading } from "./-components/response-loading";
import { ResponseOutline } from "./-components/response-outline";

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
  // Only those on the Responses page, in the order it opens in. For a host they are the
  // guests they meet.
  const rows = isLoaded
    ? sortRows(
        scheduleRows(
          guests.data,
          meetings,
          event.data.role === MemberRole.Organiser
        ),
        DEFAULT_SORT
      )
    : [];

  return (
    <div className="mx-auto w-full max-w-2xl">
      <SheetCard>
        <div className="flex items-center justify-between gap-4 border-b px-5 py-2 sm:px-8">
          <Link
            className={BACK_LINK_CLASS}
            params={{ eventId }}
            search={keepView}
            to="/events/$eventId/responses"
          >
            <ChevronLeftIcon aria-hidden="true" />
            Responses
          </Link>
          <GuestNav eventId={eventId} guestId={guestId} rows={rows} />
        </div>
        {isLoaded ? (
          <GuestResponse
            event={event.data}
            guestId={guestId}
            rows={rows}
            teams={teams.data}
          />
        ) : (
          <ResponseLoading />
        )}
      </SheetCard>
    </div>
  );
};

export const Route = createFileRoute(
  "/_auth/events/$eventId/responses/$guestId/"
)({
  validateSearch: viewSearchSchema,
  loader: (visit) => {
    loadResponses(visit, visit.params.eventId);
  },
  pendingComponent: ResponseOutline,
  component: GuestPage,
});
