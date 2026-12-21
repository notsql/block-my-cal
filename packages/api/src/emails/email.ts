import type { EmailParts } from "./components/email-layout";
import { EmailLayout } from "./components/email-layout";
import { describeMeetingTime } from "./meeting-time";

export interface Email {
  html: string;
  replyTo: string;
  subject: string;
  text: string;
  to: string;
}

// Delivers one email; the key makes a retried job's email go out only once.
export type EmailSender = (
  email: Email,
  idempotencyKey: string
) => Promise<void>;

// The text part reads in the same order as the HTML: the lead, the meeting or list, the
// rest, then the link.
const composeText = (parts: EmailParts): string => {
  const [lead, ...rest] = parts.paragraphs;
  const lines = lead === undefined ? [] : [lead];

  if (parts.meeting) {
    lines.push(`When: ${describeMeetingTime(parts.meeting)}`);
  }

  if (parts.list) {
    lines.push(`${parts.list.label}: ${parts.list.items.join(", ")}`);
  }

  lines.push(...rest);

  if (parts.link) {
    lines.push(`${parts.link.label}: ${parts.link.href}`);
  }

  return lines.join("\n\n");
};

const composeHtml = (parts: EmailParts): string => {
  const html = EmailLayout({ parts }).toString();

  if (typeof html !== "string") {
    throw new Error("[email] A template rendered asynchronously");
  }

  return `<!DOCTYPE html>${html}`;
};

export const composeEmail = (
  parts: EmailParts & { replyTo: string; to: string }
): Email => ({
  to: parts.to,
  replyTo: parts.replyTo,
  subject: parts.subject,
  text: composeText(parts),
  html: composeHtml(parts),
});
