import type { EmailContent } from "./email";
import { composeEmail } from "./email";

// For somebody whose linked accounts a code would delete, because their email is not verified.
export const useUsualSignInEmail = ({ link }: { link: string }): EmailContent =>
  composeEmail({
    fromNotcal: true,
    subject: "How to sign in to notcal",
    paragraphs: [
      "You asked for a sign-in code, but this email address is not verified yet, so we cannot send you one.",
      "Sign in with Google or Microsoft instead, whichever you have connected to notcal. Then verify your email on your account page, and codes will work from then on.",
      "If you did not ask for this, you can ignore this email.",
    ],
    link: { label: "Sign in", href: link },
  });
