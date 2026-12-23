import type { EmailContent } from "./email";
import { composeEmail } from "./email";
import type { MeetingTime } from "./meeting-time";

export const meetingCancelledEmail = (cancelled: {
  eventName: string;
  time: MeetingTime;
}): EmailContent =>
  composeEmail({
    subject: `Meeting cancelled for ${cancelled.eventName}`,
    meeting: cancelled.time,
    meetingCancelled: true,
    paragraphs: [
      `Your ${cancelled.eventName} meeting has been cancelled.`,
      "Reply to this email if you have any questions.",
    ],
  });
