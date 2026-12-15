import { Resend } from "resend";

import type { EmailSender } from "../emails/email";

export const createResendSender = (config: {
  apiKey: string;
  from: string;
}): EmailSender => {
  const resend = new Resend(config.apiKey);

  return async (email, idempotencyKey) => {
    const { error } = await resend.emails.send(
      {
        from: config.from,
        to: email.to,
        replyTo: email.replyTo,
        subject: email.subject,
        text: email.text,
        html: email.html,
      },
      { idempotencyKey }
    );

    if (error) {
      throw new Error(`[resend] ${error.statusCode}: ${error.message}`);
    }
  };
};
