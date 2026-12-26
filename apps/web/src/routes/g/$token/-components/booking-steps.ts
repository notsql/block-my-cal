import { EventMode } from "@bmc/models/event";
import { GuestStatus } from "@bmc/models/guest";

import type { PublicEvent } from "@/components/booking/booking-types";
import { isTakingChoices } from "@/components/booking/slot-days";
import type { Format } from "@/lib/format";

import type { GuestBooking } from "./guest-booking-types";

// The server takes new times until the guest's meeting is sent.
const CHANGEABLE: GuestStatus[] = [
  GuestStatus.Invited,
  GuestStatus.Submitted,
  GuestStatus.Drafted,
  GuestStatus.Unassigned,
];

export const canChangeTimes = (status: GuestStatus, event: PublicEvent) =>
  CHANGEABLE.includes(status) && isTakingChoices(event, new Date());

// Nothing to match a meeting to: invited and yet to choose, or none of their times fitted.
export const needsTimes = ({ meeting, status }: GuestBooking) =>
  meeting === null &&
  (status === GuestStatus.Invited || status === GuestStatus.Unassigned);

// Their page is the form for choosing times.
export const isChoosingTimes = (booking: GuestBooking, event: PublicEvent) =>
  needsTimes(booking) && canChangeTimes(booking.status, event);

export const whatHappensNext = (
  event: PublicEvent,
  { formatDateTime }: Format
): string => {
  if (event.mode === EventMode.Bulk && event.bulkDeadline !== null) {
    return `Times are matched after choices close on ${formatDateTime(event.bulkDeadline, event.timeZone)}, and we email you your meeting then.`;
  }

  return "The organiser confirms your meeting, and we email you when they do.";
};
