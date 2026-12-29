import { MemberRole } from "@bmc/models/event-member";

import type { Visit } from "@/lib/load-early";
import { loadEarly } from "@/lib/load-early";
import { orpc } from "@/utils/orpc";

import type { EventDetail } from "../event-detail";
import { loadEvent } from "../load-event";

// What the Responses page and a guest's own page both show. Resolves with the event as soon as
// that is known, not waiting for the rest.
export const loadResponses = async (
  visit: Visit,
  eventId: string
): Promise<EventDetail | null> => {
  const input = { eventId };

  loadEarly(visit, orpc.team.list.queryOptions({ input }));
  loadEarly(visit, orpc.guest.list.queryOptions({ input }));
  loadEarly(visit, orpc.form.get.queryOptions({ input }));

  const event = await loadEvent(visit.context.queryClient, eventId);

  if (event === null) {
    return null;
  }

  // As in useMeetings: organisers see every meeting, a host only theirs.
  if (event.role === MemberRole.Organiser) {
    loadEarly(visit, orpc.meeting.list.queryOptions({ input }));
  } else {
    loadEarly(visit, orpc.meeting.listMine.queryOptions({ input }));
  }

  return event;
};
