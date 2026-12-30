import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { orpc } from "@/utils/orpc";

import { AvailabilityOutline } from "./-components/availability-outline";
import { AvailabilitySection } from "./-components/availability-section";
import {
  AvailabilityView,
  availabilitySearchSchema,
} from "./-components/availability-view";

const AvailabilityPage = () => {
  const { eventId } = Route.useParams();
  const { member, view = AvailabilityView.Own } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { session } = Route.useRouteContext();
  const event = useQuery(orpc.event.get.queryOptions({ input: { eventId } }));
  const members = useQuery(
    orpc.eventMember.list.queryOptions({ input: { eventId } })
  );
  const own = members.data?.find(
    ({ userId }) => userId === session.data?.user.id
  );

  const changeView = (next: AvailabilityView) => {
    // Your own is the default, so it keeps the plain URL.
    navigate({
      replace: true,
      search: next === AvailabilityView.Own ? {} : { view: next },
    });
  };
  const changeMember = (memberId: string) => {
    navigate({
      replace: true,
      search: { member: memberId, view: AvailabilityView.Members },
    });
  };

  if (event.data === undefined || members.data === undefined) {
    return <AvailabilityOutline />;
  }

  if (own === undefined) {
    return null;
  }

  return (
    <AvailabilitySection
      event={event.data}
      memberId={own.id}
      onOtherChange={changeMember}
      onViewChange={changeView}
      otherId={member}
      others={members.data.filter(({ id }) => id !== own.id)}
      view={view}
    />
  );
};

export const Route = createFileRoute("/_auth/events/$eventId/availability/")({
  validateSearch: availabilitySearchSchema,
  pendingComponent: AvailabilityOutline,
  component: AvailabilityPage,
});
