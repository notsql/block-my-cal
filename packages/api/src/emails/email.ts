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

const HTML_ESCAPES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

export const escapeHtml = (value: string): string =>
  value.replace(
    /[&<>"']/gu,
    (character) => HTML_ESCAPES[character] ?? character
  );

// Paragraphs of plain text with an optional link, as both the text and HTML parts.
export const composeEmail = (parts: {
  link?: { href: string; label: string };
  paragraphs: string[];
  replyTo: string;
  subject: string;
  to: string;
}): Email => {
  const { link, paragraphs, replyTo, subject, to } = parts;
  const textLines = link
    ? [...paragraphs, `${link.label}: ${link.href}`]
    : paragraphs;
  const htmlLines = paragraphs.map((line) => `<p>${escapeHtml(line)}</p>`);

  if (link) {
    htmlLines.push(
      `<p><a href="${escapeHtml(link.href)}">${escapeHtml(link.label)}</a></p>`
    );
  }

  return {
    to,
    replyTo,
    subject,
    text: textLines.join("\n\n"),
    html: htmlLines.join("\n"),
  };
};
