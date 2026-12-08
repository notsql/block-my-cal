import type { Database } from "@bmc/db";
import type { EventMember } from "@bmc/db/schema/event-member";
import { MemberStatus } from "@bmc/models/event-member";

export const findActiveMember = async (
  db: Database,
  eventId: string,
  userId: string
): Promise<EventMember | undefined> =>
  await db.query.eventMember.findFirst({
    where: { eventId, userId, status: MemberStatus.Active },
  });
