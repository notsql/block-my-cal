import { ChangeScope, EventStatus } from "@bmc/models/event";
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

const isFixed = (status: GuestStatus, event: PublicEvent): boolean =>
  event.changeScope === ChangeScope.Nothing && HOLDING_CHOICES.includes(status);

// After the deadline only those who have booked can change them, if the event lets them.
const allowsLateChange = (status: GuestStatus, event: PublicEvent): boolean =>
  event.status === EventStatus.Open &&
  event.allowLateChanges &&
  status !== GuestStatus.Invited;

export const canChangeTimes = (status: GuestStatus, event: PublicEvent) =>
  CHANGEABLE.includes(status) &&
  !isFixed(status, event) &&
  (isTakingChoices(event, new Date()) || allowsLateChange(status, event));

// The released server leaves the scope out, and lets guests change both.
const FIXED_ANSWERS: ChangeScope[] = [
  ChangeScope.Nothing,
  ChangeScope.TimesOnly,
];

// An invited guest's first answers are not a change. An unassigned guest can choose times again
// whatever the scope, but their answers follow it.
export const canChangeAnswers = (status: GuestStatus, event: PublicEvent) =>
  canChangeTimes(status, event) &&
  (status === GuestStatus.Invited ||
    !FIXED_ANSWERS.includes(event.changeScope));

// Nothing to match a meeting to: invited and yet to choose, or none of their times fitted.
export const needsTimes = ({ meeting, status }: GuestBooking) =>
  meeting === null &&
  (status === GuestStatus.Invited || status === GuestStatus.Unassigned);

// Their page is the form for choosing times.
export const isChoosingTimes = (booking: GuestBooking, event: PublicEvent) =>
  needsTimes(booking) && canChangeTimes(booking.status, event);

export const whatHappensNext = (_event: PublicEvent, _format: Format): string =>
  "The organiser confirms your meeting, and we email you when they do.";
