import type { Email } from "./email";
import { composeEmail } from "./email";
import type { MeetingTime } from "./meeting-time";
import { describeMeetingTime } from "./meeting-time";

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
    paragraphs: [
      `There has been a change to the ${changed.eventName} meeting on ${describeMeetingTime(changed.time)}.`,
      changed.note,
    ],
    link: changed.link
      ? { label: "Accept the new time", href: changed.link }
      : undefined,
  });
