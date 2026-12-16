import type { Email } from "./email";
import { composeEmail } from "./email";

export const guestInvitationEmail = (invitation: {
  eventName: string;
  inviterName: string;
  link: string;
  replyTo: string;
  to: string;
}): Email =>
  composeEmail({
    to: invitation.to,
    replyTo: invitation.replyTo,
    subject: `Book a time for ${invitation.eventName}`,
    paragraphs: [
      `${invitation.inviterName} has invited you to book a time for ${invitation.eventName} on Block My Cal.`,
      "Keep this email: the link is how you change or cancel your booking.",
    ],
    link: { label: "Choose your times", href: invitation.link },
  });
