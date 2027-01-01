import { z } from "zod";

import type { PublicEvent } from "./event";
import type { FormAnswer } from "./form-item";
import type { MeetingFormat } from "./meeting";
import type { TimeRange } from "./time-range";

const MAX_GUEST_NAME = 200;

// A draft may not have a name yet.
export const draftNameSchema = z
  .string()
  .trim()
  .max(MAX_GUEST_NAME, `Keep the name under ${MAX_GUEST_NAME} characters`);

export const guestNameSchema = draftNameSchema.min(1, "Enter a name");

// Guests and members alike: stored trimmed and lowercased, so one address is one person.
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter an email address like name@example.com"));

// What organisers, hosts and guests themselves can see of a guest.
export const VisibleGuestStatus = {
  Invited: "invited",
  Submitted: "submitted",
  Drafted: "drafted",
  Sent: "sent",
  Accepted: "accepted",
  Unassigned: "unassigned",
  Cancelled: "cancelled",
} as const;
export type VisibleGuestStatus =
  (typeof VisibleGuestStatus)[keyof typeof VisibleGuestStatus];

export const GuestStatus = {
  // Filled in on the open link but not booked, so not yet a guest to anybody else. Not to be
  // confused with Drafted, whose meeting is drafted.
  Draft: "draft",
  ...VisibleGuestStatus,
} as const;
export type GuestStatus = (typeof GuestStatus)[keyof typeof GuestStatus];

// What organisers and hosts see of a guest: never the token hash.
export interface GuestView {
  email: string;
  eventId: string;
  id: string;
  // The guest's live meeting, draft or sent.
  meetingId: string | null;
  name: string;
  // For a web app from before times were ranges: the starts, every interview length from
  // midnight, whose whole interview lies inside `times`. The same below.
  slotStarts: Date[];
  status: VisibleGuestStatus;
  submittedAt: Date | null;
  teamIds: string[];
  // When the guest is free: merged, earliest first. The same below.
  times: TimeRange[];
}

// What a guest sees of their own booking through their link.
export interface Booking {
  email: string;
  eventName: string;
  // Shown once it has been sent; a draft can still change before then.
  meeting: {
    endsAt: Date;
    format: MeetingFormat;
    // Where to join: the call made for the meeting, or the organiser's own link.
    meetUrl: string | null;
    // Google or Outlook has already invited the guest, so adding it themselves would double it.
    onOrganiserCalendar: boolean;
    roomName: string | null;
    startsAt: Date;
  } | null;
  name: string;
  publicSlug: string;
  slotStarts: Date[];
  status: VisibleGuestStatus;
  teamIds: string[];
  times: TimeRange[];
}

// What a guest has filled in and saved to finish later. It is not a booking.
export interface GuestDraft {
  answers: FormAnswer[];
  name: string;
  teamIds: string[];
  times: TimeRange[];
}

// A draft as the server gives it back.
export interface SavedGuestDraft extends GuestDraft {
  slotStarts: Date[];
}

// The times a guest can choose from: when they could be interviewed or, while nobody on their
// teams is free, whenever the event is open.
export interface OfferedTimes {
  isNoneFree: boolean;
  times: TimeRange[];
}

// A booking just made. The token is that of the guest's own link, as emailed to them.
export interface SubmittedBooking extends Booking {
  token: string;
}

// A guest's own page: their booking with its event, in one call. The event is null
// when it is no longer public.
export interface BookingWithEvent extends Booking {
  // The guest's own answers.
  answers: FormAnswer[];
  event: PublicEvent | null;
}
