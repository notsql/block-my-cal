import type { EventDetail } from "./event-detail";

const NAMED = 2;

const list = new Intl.ListFormat("en-GB", { type: "conjunction" });

// "Only @example.com, ada@example.com and 3 more": whose emails can book by the open link.
export const allowedEmailsText = ({
  allowedEmails,
  verifyEmail,
}: Pick<EventDetail, "allowedEmails" | "verifyEmail">): string => {
  if (allowedEmails.length === 0) {
    return verifyEmail ? "Any verified email address" : "Any email address";
  }

  const named = allowedEmails.slice(0, NAMED);
  const others = allowedEmails.length - named.length;

  return `Only ${list.format(others === 0 ? named : [...named, `${others} more`])}`;
};
