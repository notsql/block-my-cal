import { EventFormat } from "@bmc/models/event";
import { MemberRole } from "@bmc/models/event-member";

import type { Visit } from "@/lib/load-early";
import { loadEarly } from "@/lib/load-early";
import { orpc } from "@/utils/orpc";

import { loadResponses } from "./load-responses";

// The Responses page, with what an organiser needs to move meetings.
export const loadSchedule = async (
  visit: Visit,
  eventId: string
): Promise<void> => {
  const input = { eventId };
  const event = await loadResponses(visit, eventId);

  if (event?.role !== MemberRole.Organiser) {
    return;
  }

  loadEarly(visit, orpc.meetingEdit.options.queryOptions({ input }));

  // Online events have no rooms.
  if (event.format !== EventFormat.Online) {
    loadEarly(visit, orpc.room.list.queryOptions({ input }));
  }
};
