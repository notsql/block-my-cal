import type { AuthEmails } from "@bmc/auth";

import type { EmailSender } from "./email";
import { signInCodeEmail } from "./sign-in-code";
import { useUsualSignInEmail } from "./use-usual-sign-in";

// Sent straight away rather than as jobs, because somebody is waiting for them. Each send has
// its own key: asking twice means wanting two emails.
export const createAuthEmails = ({
  sendEmail,
  webUrl,
}: {
  sendEmail: EmailSender;
  webUrl: string;
}): AuthEmails => ({
  sendCode: async ({ to, code, purpose }) => {
    await sendEmail(
      { to, ...signInCodeEmail({ code, purpose }) },
      crypto.randomUUID()
    );
  },
  sendUseUsualSignIn: async ({ to }) => {
    await sendEmail(
      { to, ...useUsualSignInEmail({ link: `${webUrl}/login` }) },
      crypto.randomUUID()
    );
  },
});
