import type { EmailContent } from "./email";
import { composeEmail } from "./email";
import type { MeetingTime } from "./meeting-time";

export const slotReleasedEmail = (released: {
  eventName: string;
  link: string;
  time: MeetingTime;
}): EmailContent =>
  composeEmail({
    subject: `Choose a new time for ${released.eventName}`,
    meeting: released.time,
    paragraphs: [
      `Your ${released.eventName} meeting has been released.`,
      "Please choose a new time. Keep this email: the link is how you change or cancel your booking.",
    ],
    link: { label: "Choose a new time", href: released.link },
  });
