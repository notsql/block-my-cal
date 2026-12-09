import type { Database } from "@bmc/db";
import type { EventDashboard } from "@bmc/models/event";

import { listHostLoads } from "./event-member.service";
import { countGuestsByStatus } from "./guest.service";
import { listMeetingIdsNeedingAttention } from "./meeting.service";

export const getDashboard = async (
  db: Database,
  eventId: string
): Promise<EventDashboard> => ({
  guestCounts: await countGuestsByStatus(db, eventId),
  hostLoads: await listHostLoads(db, eventId),
  meetingsNeedingAttention: await listMeetingIdsNeedingAttention(db, eventId),
});
