import type { MeetingFormat } from "./meeting";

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
    roomName: string | null;
    startsAt: Date;
  } | null;
  name: string;
  publicSlug: string;
  slotStarts: Date[];
  status: GuestStatus;
  teamIds: string[];
}
