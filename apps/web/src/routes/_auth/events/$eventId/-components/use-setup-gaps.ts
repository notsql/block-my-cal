import { MemberRole } from "@bmc/models/event-member";
import { useQuery } from "@tanstack/react-query";

import { orpc } from "@/utils/orpc";

// What still stops guests from booking; undefined until the members load. An event with
// no teams is fine: guests book with All.
export const useSetupGaps = (
  eventId: string,
  enabled: boolean
): string[] | undefined => {
  const members = useQuery({
    ...orpc.eventMember.list.queryOptions({ input: { eventId } }),
    enabled,
  });

  if (members.data === undefined) {
    return;
  }

  if (!members.data.some((member) => member.role === MemberRole.Host)) {
    return ["No hosts yet, so there are no slots to book."];
  }

  return [];
};
