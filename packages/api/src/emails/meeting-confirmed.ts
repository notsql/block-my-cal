import type { Email } from "./email";
import { composeEmail } from "./email";
import type { MeetingTime } from "./meeting-time";
import { describeMeetingTime } from "./meeting-time";

export const meetingConfirmedEmail = (confirmed: {
  eventName: string;
  replyTo: string;
  time: MeetingTime;
  to: string;
}): Email =>
  composeEmail({
    to: confirmed.to,
    replyTo: confirmed.replyTo,
    subject: `Meeting confirmed for ${confirmed.eventName}`,
    paragraphs: [
      `The ${confirmed.eventName} meeting on ${describeMeetingTime(confirmed.time)} is confirmed.`,
    ],
  });
