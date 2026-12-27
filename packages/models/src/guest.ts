import { z } from "zod";

import type { PublicEvent } from "./event";
import type { FormAnswer } from "./form-item";
import type { MeetingFormat } from "./meeting";

const MAX_GUEST_NAME = 200;

export const guestNameSchema = z
  .string()
  .trim()
  .min(1, "Enter a name")
  .max(MAX_GUEST_NAME, `Keep the name under ${MAX_GUEST_NAME} characters`);

// Guests and members alike: stored trimmed and lowercased, so one address is one person.
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Enter an email address like name@example.com"));

export const GuestStatus = {
  Invited: "invited",
  Submitted: "submitted",
  Drafted: "drafted",
  Sent: "sent",
  Accepted: "accepted",
  Unassigned: "unassigned",
  Cancelled: "cancelled",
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
  slotStarts: Date[];
  status: GuestStatus;
  submittedAt: Date | null;
  teamIds: string[];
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
  status: GuestStatus;
  teamIds: string[];
}

// A booking just made. The token is that of the guest's own link, as emailed to them.
export interface SubmittedBooking extends Booking {
  token: string;
}

// A guest's own page: their booking with its event, in one call. The event is null
// when it is no longer public.
export interface BookingWithEvent extends Booking {
  // The guest's own answers. Optional because an older server does not send them.
  answers?: FormAnswer[];
  event: PublicEvent | null;
}
