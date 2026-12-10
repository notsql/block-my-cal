import { MemberRole } from "@bmc/models/event-member";
import { Skeleton } from "@bmc/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";

import { orpc } from "@/utils/orpc";

import { isUnplacedHost } from "./member-access";
import { SetupChecklist } from "./setup-checklist";

export const SetupSection = ({ eventId }: { eventId: string }) => {
  const teams = useQuery(orpc.team.list.queryOptions({ input: { eventId } }));
  const members = useQuery(
    orpc.eventMember.list.queryOptions({ input: { eventId } })
  );

  if (teams.data === undefined || members.data === undefined) {
    return <Skeleton className="h-48 w-full" />;
  }

  const hosts = members.data.filter(
    (member) => member.role === MemberRole.Host
  );
  const unplacedHostCount = hosts.filter(isUnplacedHost).length;

  return (
    <SetupChecklist
      eventId={eventId}
      hostCount={hosts.length}
      teamCount={teams.data.length}
      unplacedHostCount={unplacedHostCount}
    />
  );
};
