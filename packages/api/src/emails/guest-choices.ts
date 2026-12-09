import type { Email } from "./email";
import { escapeHtml } from "./email";

interface GuestChoices {
  eventName: string;
  link: string;
  replyTo: string;
  to: string;
}

export const guestChoicesEmail = (choices: GuestChoices): Email => {
  const { eventName, link, replyTo, to } = choices;
  const received = `We have your choices for ${eventName}. You will get another email once your meeting is confirmed.`;
  const keep =
    "Keep this email: the link is how you change or cancel your booking.";

  const text = [received, `View or change your booking: ${link}`, keep].join(
    "\n\n"
  );

  const html = [
    `<p>${escapeHtml(received)}</p>`,
    `<p><a href="${escapeHtml(link)}">View or change your booking</a></p>`,
    `<p>${keep}</p>`,
  ].join("\n");

  return {
    to,
    replyTo,
    subject: `Your choices for ${eventName}`,
    text,
    html,
  };
};
