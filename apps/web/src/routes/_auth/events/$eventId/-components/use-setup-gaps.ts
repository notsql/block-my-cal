import { MemberRole } from "@bmc/models/event-member";
import { useQuery } from "@tanstack/react-query";

import { orpc } from "@/utils/orpc";

// What still stops guests from booking; undefined until both lists load.
export const useSetupGaps = (
  eventId: string,
  enabled: boolean
): string[] | undefined => {
  const teams = useQuery({
    ...orpc.team.list.queryOptions({ input: { eventId } }),
    enabled,
  });
  const members = useQuery({
    ...orpc.eventMember.list.queryOptions({ input: { eventId } }),
    enabled,
  });

  if (teams.data === undefined || members.data === undefined) {
    return;
  }

  const gaps: string[] = [];

  if (teams.data.length === 0) {
    gaps.push("No teams yet, so guests have nothing to choose.");
  }

  if (!members.data.some((member) => member.role === MemberRole.Host)) {
    gaps.push("No hosts yet, so there are no slots to book.");
  }

  return gaps;
};
