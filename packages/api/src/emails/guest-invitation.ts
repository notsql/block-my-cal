import type { Email } from "./email";
import { escapeHtml } from "./email";

interface GuestInvitation {
  eventName: string;
  inviterName: string;
  link: string;
  replyTo: string;
  to: string;
}

export const guestInvitationEmail = (invitation: GuestInvitation): Email => {
  const { eventName, inviterName, link, replyTo, to } = invitation;

  const text = [
    `${inviterName} has invited you to book a time for ${eventName} on Block My Cal.`,
    `Choose your times: ${link}`,
    "Keep this email: the link is how you change or cancel your booking.",
  ].join("\n\n");

  const html = [
    `<p>${escapeHtml(inviterName)} has invited you to book a time for ${escapeHtml(eventName)} on Block My Cal.</p>`,
    `<p><a href="${escapeHtml(link)}">Choose your times</a></p>`,
    "<p>Keep this email: the link is how you change or cancel your booking.</p>",
  ].join("\n");

  return {
    to,
    replyTo,
    subject: `Book a time for ${eventName}`,
    text,
    html,
  };
};
