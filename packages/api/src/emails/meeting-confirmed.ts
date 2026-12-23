import type { EmailContent } from "./email";
import { composeEmail } from "./email";
import type { MeetingTime } from "./meeting-time";

export const meetingConfirmedEmail = (confirmed: {
  eventName: string;
  joinUrl?: string | null;
  time: MeetingTime;
}): EmailContent =>
  composeEmail({
    subject: `Meeting confirmed for ${confirmed.eventName}`,
    meeting: confirmed.time,
    paragraphs: [`Your ${confirmed.eventName} meeting is confirmed.`],
    link: confirmed.joinUrl
      ? { label: "Join meeting", href: confirmed.joinUrl }
      : undefined,
  });
