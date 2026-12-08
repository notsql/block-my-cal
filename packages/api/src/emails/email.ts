export interface Email {
  html: string;
  replyTo: string;
  subject: string;
  text: string;
  to: string;
}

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
