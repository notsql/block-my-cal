import type { Database } from "@bmc/db";
import type { EventDashboard } from "@bmc/models/event";

import { listHostLoads } from "./event-member.service";
import { countGuestsByStatus } from "./guest.service";
import { listMeetingIdsNeedingAttention } from "./meeting.service";

export const getDashboard = async (
  db: Database,
  eventId: string
): Promise<EventDashboard> => {
  // Independent reads outside a transaction, so each can take its own pooled connection.
  const [guestCounts, hostLoads, meetingsNeedingAttention] = await Promise.all([
    countGuestsByStatus(db, eventId),
    listHostLoads(db, eventId),
    listMeetingIdsNeedingAttention(db, eventId),
  ]);

  return { guestCounts, hostLoads, meetingsNeedingAttention };
};
