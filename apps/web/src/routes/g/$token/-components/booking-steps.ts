import { EventStatus } from "@bmc/models/event";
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

// Those whose choices stand. The others have yet to choose, or were asked to again, so they are
// not changing a booking.
const HOLDING_CHOICES: GuestStatus[] = [
  GuestStatus.Submitted,
  GuestStatus.Drafted,
];

// An older server does not say, and lets everyone change theirs.
const isFixed = (status: GuestStatus, event: PublicEvent): boolean =>
  event.allowChanges === false && HOLDING_CHOICES.includes(status);

// After the deadline only those who have booked can change them, if the event lets them. An
// older server does not say, which counts as no.
const allowsLateChange = (status: GuestStatus, event: PublicEvent): boolean =>
  event.status === EventStatus.Open &&
  event.allowLateChanges === true &&
  status !== GuestStatus.Invited;

export const canChangeTimes = (status: GuestStatus, event: PublicEvent) =>
  CHANGEABLE.includes(status) &&
  !isFixed(status, event) &&
  (isTakingChoices(event, new Date()) || allowsLateChange(status, event));

// Nothing to match a meeting to: invited and yet to choose, or none of their times fitted.
export const needsTimes = ({ meeting, status }: GuestBooking) =>
  meeting === null &&
  (status === GuestStatus.Invited || status === GuestStatus.Unassigned);

// Their page is the form for choosing times.
export const isChoosingTimes = (booking: GuestBooking, event: PublicEvent) =>
  needsTimes(booking) && canChangeTimes(booking.status, event);

export const whatHappensNext = (_event: PublicEvent, _format: Format): string =>
  "The organiser confirms your meeting, and we email you when they do.";
