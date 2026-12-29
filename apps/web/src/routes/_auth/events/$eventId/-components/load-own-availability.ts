import type { Visit } from "@/lib/load-early";
import { loadEarly } from "@/lib/load-early";
import { orpc } from "@/utils/orpc";

// The event's members, then the times the signed-in one of them has marked free.
export const loadOwnAvailability = async (
  visit: Visit,
  eventId: string,
  userId: string | undefined
): Promise<void> => {
  const members = await loadEarly(
    visit,
    orpc.eventMember.list.queryOptions({ input: { eventId } })
  );
  const own = members?.find((member) => member.userId === userId);

  if (own === undefined) {
    return;
  }

  await loadEarly(
    visit,
    orpc.availabilityBlock.list.queryOptions({
      input: { eventId, owner: { memberId: own.id } },
    })
  );
};
