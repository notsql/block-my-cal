import type { EmailContent } from "./email";
import { composeEmail } from "./email";

export const guestDraftSavedEmail = (draft: {
  eventName: string;
  link: string;
}): EmailContent =>
  composeEmail({
    subject: `Your draft for ${draft.eventName}`,
    paragraphs: [
      `We have saved what you filled in for ${draft.eventName}. You have not booked a time yet.`,
      "To continue on any device, open the booking page and enter a code sent to this email address.",
    ],
    link: { label: "Continue your booking", href: draft.link },
  });
