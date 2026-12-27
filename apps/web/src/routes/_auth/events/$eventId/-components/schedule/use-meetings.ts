import type { MemberRole as Role } from "@bmc/models/event-member";
import { MemberRole } from "@bmc/models/event-member";
import { useQuery } from "@tanstack/react-query";

import { orpc } from "@/utils/orpc";

import type { Meeting } from "./meeting-types";

// Organisers see every meeting; a host only theirs. Undefined until loaded.
export const useMeetings = (
  eventId: string,
  // Undefined until known.
  role: Role | undefined
): Meeting[] | undefined => {
  const isOrganiser = role === MemberRole.Organiser;
  const all = useQuery({
    ...orpc.meeting.list.queryOptions({ input: { eventId } }),
    enabled: isOrganiser,
  });
  const mine = useQuery({
    ...orpc.meeting.listMine.queryOptions({ input: { eventId } }),
    enabled: role !== undefined && !isOrganiser,
  });

  return isOrganiser ? all.data : mine.data;
};
