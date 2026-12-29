import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { orpc } from "@/utils/orpc";

import { AvailabilityOutline } from "./-components/availability-outline";
import { AvailabilitySection } from "./-components/availability-section";

const AvailabilityPage = () => {
  const { eventId } = Route.useParams();
  const { session } = Route.useRouteContext();
  const event = useQuery(orpc.event.get.queryOptions({ input: { eventId } }));
  const members = useQuery(
    orpc.eventMember.list.queryOptions({ input: { eventId } })
  );
  const own = members.data?.find(
    (member) => member.userId === session.data?.user.id
  );

  if (event.data === undefined || members.data === undefined) {
    return <AvailabilityOutline />;
  }

  if (own === undefined) {
    return null;
  }

  return <AvailabilitySection event={event.data} memberId={own.id} />;
};

export const Route = createFileRoute("/_auth/events/$eventId/availability/")({
  pendingComponent: AvailabilityOutline,
  component: AvailabilityPage,
});
