import type { Email } from "./email";
import { composeEmail } from "./email";
import type { MeetingTime } from "./meeting-time";
import { describeMeetingTime } from "./meeting-time";

export const meetingCancelledEmail = (cancelled: {
  eventName: string;
  replyTo: string;
  time: MeetingTime;
  to: string;
}): Email =>
  composeEmail({
    to: cancelled.to,
    replyTo: cancelled.replyTo,
    subject: `Meeting cancelled for ${cancelled.eventName}`,
    paragraphs: [
      `The ${cancelled.eventName} meeting on ${describeMeetingTime(cancelled.time)} has been cancelled.`,
      "Reply to this email if you have any questions.",
    ],
  });
