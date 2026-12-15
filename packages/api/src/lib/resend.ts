import type { EmailSender } from "../emails/email";

const RESEND_EMAILS_URL = "https://api.resend.com/emails";

// Resend explains a refusal in a JSON `message`; anything else is passed on as it came.
const readMessage = (body: string): string => {
  try {
    const parsed: unknown = JSON.parse(body);

    if (
      typeof parsed === "object" &&
      parsed !== null &&
      "message" in parsed &&
      typeof parsed.message === "string"
    ) {
      return parsed.message;
    }

    return body;
  } catch {
    return body;
  }
};

export const createResendSender =
  (config: { apiKey: string; from: string }): EmailSender =>
  async (email, idempotencyKey) => {
    const response = await fetch(RESEND_EMAILS_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify({
        from: config.from,
        to: email.to,
        reply_to: email.replyTo,
        subject: email.subject,
        text: email.text,
        html: email.html,
      }),
    });

    if (!response.ok) {
      const reason = await response.text();
      throw new Error(`[resend] ${response.status}: ${readMessage(reason)}`);
    }
  };
