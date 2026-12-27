import type { EmailContent } from "./email";
import { composeEmail } from "./email";

export const guestInvitationEmail = (invitation: {
  // Whether the guest can change their booking later; they can when left out.
  canChange?: boolean;
  eventName: string;
  inviterName: string;
  link: string;
}): EmailContent =>
  composeEmail({
    subject: `Book a time for ${invitation.eventName}`,
    paragraphs: [
      `${invitation.inviterName} has invited you to book a time for ${invitation.eventName} on notcal.`,
      invitation.canChange === false
        ? "Keep this email: the link is how you view or cancel your booking."
        : "Keep this email: the link is how you change or cancel your booking.",
    ],
    link: { label: "Choose your times", href: invitation.link },
  });
