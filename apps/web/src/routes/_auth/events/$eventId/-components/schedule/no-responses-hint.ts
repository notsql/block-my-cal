import { EventAccess, EventStatus } from "@bmc/models/event";
import { MemberRole } from "@bmc/models/event-member";

import type { EventDetail } from "../event-detail";

const OPEN_ACCESS_HINTS: Record<EventStatus, string> = {
  [EventStatus.Draft]: "Open bookings from Share to start taking responses.",
  [EventStatus.Open]:
    "Share your booking link. Guests show up here once they book.",
  [EventStatus.Closed]:
    "Bookings are closed. Reopen them from Share to take responses.",
};

// How the event's first guests will arrive. Only organisers can invite them.
export const noResponsesHint = ({
  access,
  role,
  status,
}: Pick<EventDetail, "access" | "role" | "status">): string => {
  if (access === EventAccess.Open) {
    return OPEN_ACCESS_HINTS[status];
  }

  if (role === MemberRole.Organiser) {
    return "Invite a guest and they show up here.";
  }

  return "Guests show up here once they are invited.";
};
