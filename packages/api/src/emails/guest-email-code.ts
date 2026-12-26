import type { EmailContent } from "./email";
import { composeEmail } from "./email";

export const guestEmailCodeEmail = ({
  code,
  eventName,
}: {
  code: string;
  eventName: string;
}): EmailContent =>
  composeEmail({
    fromNotcal: true,
    subject: `${code} is your notcal verification code`,
    paragraphs: [
      `Enter ${code} on notcal to book a time for ${eventName}. The code lasts 10 minutes.`,
      "If you did not ask for this, you can ignore this email.",
    ],
  });
