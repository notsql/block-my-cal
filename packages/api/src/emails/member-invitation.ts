import { MemberRole } from "@bmc/models/event-member";

import type { Email } from "./email";
import { escapeHtml } from "./email";

interface MemberInvitation {
  eventName: string;
  inviterName: string;
  link: string;
  replyTo: string;
  role: MemberRole;
  to: string;
}

export const memberInvitationEmail = (invitation: MemberInvitation): Email => {
  const { eventName, inviterName, link, replyTo, role, to } = invitation;
  const asRole =
    role === MemberRole.Organiser ? "as an organiser" : "as a host";

  const text = [
    `${inviterName} has invited you to help run ${eventName} on Block My Cal ${asRole}.`,
    `Accept the invitation: ${link}`,
    "If you were not expecting this, you can ignore this email.",
  ].join("\n\n");

  const html = [
    `<p>${escapeHtml(inviterName)} has invited you to help run ${escapeHtml(eventName)} on Block My Cal ${asRole}.</p>`,
    `<p><a href="${escapeHtml(link)}">Accept the invitation</a></p>`,
    "<p>If you were not expecting this, you can ignore this email.</p>",
  ].join("\n");

  return {
    to,
    replyTo,
    subject: `You're invited to help run ${eventName}`,
    text,
    html,
  };
};
