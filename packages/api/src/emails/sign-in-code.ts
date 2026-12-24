import type { EmailContent } from "./email";
import { composeEmail } from "./email";

export const signInCodeEmail = ({
  code,
  purpose,
}: {
  code: string;
  purpose: "sign-in" | "verify";
}): EmailContent => {
  const kind = purpose === "sign-in" ? "sign-in" : "verification";

  return composeEmail({
    fromNotcal: true,
    subject: `${code} is your notcal ${kind} code`,
    paragraphs: [
      `Enter ${code} on notcal. The code lasts 10 minutes.`,
      "If you did not ask for this, you can ignore this email.",
    ],
  });
};
