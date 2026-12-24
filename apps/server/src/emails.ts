import { env } from "cloudflare:workers";
import { createAuthEmails } from "@bmc/api/emails/auth-emails";
import { createResendSender } from "@bmc/api/lib/resend";

export const sendEmail = createResendSender({
  apiKey: env.RESEND_API_KEY,
  from: env.EMAIL_FROM,
});

export const authEmails = createAuthEmails({
  sendEmail,
  webUrl: env.CORS_ORIGIN,
});
