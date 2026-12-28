import type { EventDetail } from "./event-detail";

// What the Share dialog shows: everything in short, or one thing to change.
export const ShareView = {
  AllowedEmails: "allowed_emails",
  ClosingDate: "closing_date",
  Overview: "overview",
} as const;

export type ShareView = (typeof ShareView)[keyof typeof ShareView];

export interface ShareDetailProps {
  event: EventDetail;
  // Whether the dialog is open, as it fades out for a moment once closed.
  isOpen: boolean;
  onBack: () => void;
}
