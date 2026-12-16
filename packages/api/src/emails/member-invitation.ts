import { MemberRole } from "@bmc/models/event-member";

import type { Email } from "./email";
import { composeEmail } from "./email";

export const memberInvitationEmail = (invitation: {
  eventName: string;
  inviterName: string;
  link: string;
  replyTo: string;
  role: MemberRole;
  to: string;
}): Email => {
  const asRole =
    invitation.role === MemberRole.Organiser ? "as an organiser" : "as a host";

  return composeEmail({
    to: invitation.to,
    replyTo: invitation.replyTo,
    subject: `You're invited to help run ${invitation.eventName}`,
    paragraphs: [
      `${invitation.inviterName} has invited you to help run ${invitation.eventName} on Block My Cal ${asRole}.`,
      "If you were not expecting this, you can ignore this email.",
    ],
    link: { label: "Accept the invitation", href: invitation.link },
  });
};
