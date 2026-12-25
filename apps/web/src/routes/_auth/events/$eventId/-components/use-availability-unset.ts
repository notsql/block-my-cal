import { useQuery } from "@tanstack/react-query";

import { orpc } from "@/utils/orpc";

import type { EventDetail } from "./event-detail";

// Whether the signed-in user is a member who has not marked any time free. False until that is known.
export const useAvailabilityUnset = (event: EventDetail, userId: string) => {
  const members = useQuery(
    orpc.eventMember.list.queryOptions({ input: { eventId: event.id } })
  );
  const own = members.data?.find((member) => member.userId === userId);
  const isMember = own !== undefined;
  const blocks = useQuery({
    ...orpc.availabilityBlock.list.queryOptions({
      input: { eventId: event.id, owner: { memberId: own?.id ?? "" } },
    }),
    enabled: isMember,
  });

  return isMember && blocks.data?.length === 0;
};
