import { EventMode } from "@bmc/models/event";
import { GuestStatus } from "@bmc/models/guest";

import type { PublicEvent } from "@/components/booking/booking-types";
import { isTakingChoices } from "@/components/booking/slot-days";
import type { Format } from "@/lib/format";

// The server takes new times until the guest's meeting is sent.
const CHANGEABLE: GuestStatus[] = [
  GuestStatus.Invited,
  GuestStatus.Submitted,
  GuestStatus.Drafted,
  GuestStatus.Unassigned,
];

export const canChangeTimes = (status: GuestStatus, event: PublicEvent) =>
  CHANGEABLE.includes(status) && isTakingChoices(event, new Date());

export const whatHappensNext = (
  event: PublicEvent,
  { formatDateTime }: Format
): string => {
  if (event.mode === EventMode.Bulk && event.bulkDeadline !== null) {
    return `Times are matched after choices close on ${formatDateTime(event.bulkDeadline, event.timeZone)}, and we email you your meeting then.`;
  }

  return "The organiser confirms your meeting, and we email you when they do.";
};
