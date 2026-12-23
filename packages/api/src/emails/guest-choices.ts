import type { EmailContent } from "./email";
import { composeEmail } from "./email";

export const guestChoicesEmail = (choices: {
  eventName: string;
  link: string;
}): EmailContent =>
  composeEmail({
    subject: `Your choices for ${choices.eventName}`,
    paragraphs: [
      `We have your choices for ${choices.eventName}. You will get another email once your meeting is confirmed.`,
      "Keep this email: the link is how you change or cancel your booking.",
    ],
    link: { label: "View or change your booking", href: choices.link },
  });
