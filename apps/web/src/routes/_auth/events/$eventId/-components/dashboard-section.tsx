import { Skeleton } from "@bmc/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";

import { orpc } from "@/utils/orpc";

import { EventDashboard } from "./event-dashboard";

export const DashboardSection = ({ eventId }: { eventId: string }) => {
  const { data: dashboard } = useQuery(
    orpc.event.dashboard.queryOptions({ input: { eventId } })
  );

  if (dashboard === undefined) {
    return <Skeleton className="h-64 w-full" />;
  }

  return <EventDashboard dashboard={dashboard} />;
};
