import type { Email } from "./email";
import { composeEmail } from "./email";
import type { MeetingTime } from "./meeting-time";
import { describeMeetingTime } from "./meeting-time";

export const meetingScheduledEmail = (scheduled: {
  eventName: string;
  guestNames: string[];
  replyTo: string;
  time: MeetingTime;
  to: string;
}): Email =>
  composeEmail({
    to: scheduled.to,
    replyTo: scheduled.replyTo,
    subject: `You have been scheduled for ${scheduled.eventName}`,
    paragraphs: [
      `You are on the panel for a ${scheduled.eventName} meeting on ${describeMeetingTime(scheduled.time)}.`,
      `Guests: ${scheduled.guestNames.join(", ")}.`,
    ],
  });
