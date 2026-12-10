import { MemberRole } from "@bmc/models/event-member";
import { Skeleton } from "@bmc/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";

import { orpc } from "@/utils/orpc";

import { SetupChecklist } from "./setup-checklist";

export const SetupSection = ({ eventId }: { eventId: string }) => {
  const teams = useQuery(orpc.team.list.queryOptions({ input: { eventId } }));
  const members = useQuery(
    orpc.eventMember.list.queryOptions({ input: { eventId } })
  );

  if (teams.data === undefined || members.data === undefined) {
    return <Skeleton className="h-48 w-full" />;
  }

  const hostCount = members.data.filter(
    (member) => member.role === MemberRole.Host
  ).length;

  return <SetupChecklist hostCount={hostCount} teamCount={teams.data.length} />;
};
