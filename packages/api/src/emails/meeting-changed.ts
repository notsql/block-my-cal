import type { Email } from "./email";
import { composeEmail } from "./email";
import type { MeetingTime } from "./meeting-time";

export const meetingChangedEmail = (changed: {
  eventName: string;
  link?: string;
  // What changed for this recipient.
  note: string;
  replyTo: string;
  time: MeetingTime;
  to: string;
}): Email =>
  composeEmail({
    to: changed.to,
    replyTo: changed.replyTo,
    subject: `Meeting changed for ${changed.eventName}`,
    meeting: changed.time,
    paragraphs: [
      `There has been a change to your ${changed.eventName} meeting.`,
      changed.note,
    ],
    link: changed.link
      ? { label: "Accept the new time", href: changed.link }
      : undefined,
  });
