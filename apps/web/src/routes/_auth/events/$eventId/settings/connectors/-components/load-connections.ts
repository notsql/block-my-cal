import { MemberRole } from "@bmc/models/event-member";

import type { Visit } from "@/lib/load-early";
import { loadEarly } from "@/lib/load-early";
import { orpc } from "@/utils/orpc";

import { loadEvent } from "../../../-components/load-event";

// The API refuses hosts, so this waits to know who is asking.
export const loadConnections = async (
  visit: Visit,
  eventId: string
): Promise<void> => {
  const event = await loadEvent(visit.context.queryClient, eventId);

  if (event?.role !== MemberRole.Organiser) {
    return;
  }

  await loadEarly(
    visit,
    orpc.connection.list.queryOptions({ input: { eventId } })
  );
};
