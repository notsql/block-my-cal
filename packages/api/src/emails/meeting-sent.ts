import type { Email } from "./email";
import { composeEmail } from "./email";
import type { MeetingTime } from "./meeting-time";

export const meetingSentEmail = (sent: {
  eventName: string;
  link: string;
  replyTo: string;
  time: MeetingTime;
  to: string;
}): Email =>
  composeEmail({
    to: sent.to,
    replyTo: sent.replyTo,
    subject: `Your meeting for ${sent.eventName}`,
    meeting: sent.time,
    paragraphs: [
      `Your meeting for ${sent.eventName} has been booked.`,
      "Please accept it so the panel knows you are coming. Keep this email: the link is also how you view or cancel your booking.",
    ],
    link: { label: "Accept your meeting", href: sent.link },
  });
