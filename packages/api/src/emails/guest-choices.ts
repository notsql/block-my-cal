import type { EmailContent } from "./email";
import { composeEmail } from "./email";

export const guestChoicesEmail = (choices: {
  // Whether the guest can change their choices; nothing is promised when left out.
  canChange?: boolean;
  eventName: string;
  link: string;
}): EmailContent =>
  composeEmail({
    subject: `Your choices for ${choices.eventName}`,
    paragraphs: [
      `We have your choices for ${choices.eventName}. You will get another email once your meeting is confirmed.`,
      choices.canChange
        ? "Keep this email: the link is how you change or cancel your booking."
        : "Keep this email: the link is how you view or cancel your booking.",
    ],
    link: {
      label: choices.canChange
        ? "View or change your booking"
        : "View your booking",
      href: choices.link,
    },
  });
