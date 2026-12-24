import { describe, expect, it, vi } from "vitest";

import { createAuthEmails } from "../../src/emails/auth-emails";
import type { EmailSender } from "../../src/emails/email";
import { signInCodeEmail } from "../../src/emails/sign-in-code";
import { useUsualSignInEmail } from "../../src/emails/use-usual-sign-in";

const TO = "alice@example.com";

const setUp = () => {
  const sendEmail = vi.fn<EmailSender>(() => Promise.resolve());

  return {
    emails: createAuthEmails({ sendEmail, webUrl: "https://bmc.test" }),
    sendEmail,
  };
};

describe("createAuthEmails", () => {
  it.each(["sign-in", "verify"] as const)(
    "sends a code to %s, with no reply-to",
    async (purpose) => {
      const { emails, sendEmail } = setUp();

      await emails.sendCode({ to: TO, code: "123456", purpose });

      expect(sendEmail).toHaveBeenCalledOnce();
      const [email] = sendEmail.mock.calls[0] ?? [];
      expect(email).toEqual({
        to: TO,
        ...signInCodeEmail({ code: "123456", purpose }),
      });
    }
  );

  it("sends the way to sign in with a link to the login page, with no reply-to", async () => {
    const { emails, sendEmail } = setUp();

    await emails.sendUseUsualSignIn({ to: TO });

    expect(sendEmail).toHaveBeenCalledOnce();
    const [email] = sendEmail.mock.calls[0] ?? [];
    expect(email).toEqual({
      to: TO,
      ...useUsualSignInEmail({ link: "https://bmc.test/login" }),
    });
  });

  // Resend drops an email whose key it has already seen.
  it("gives every send its own idempotency key, even for the same message", async () => {
    const { emails, sendEmail } = setUp();
    const message = { to: TO, code: "123456", purpose: "sign-in" } as const;

    await emails.sendCode(message);
    await emails.sendCode(message);
    await emails.sendUseUsualSignIn({ to: TO });
    await emails.sendUseUsualSignIn({ to: TO });

    const keys = sendEmail.mock.calls.map(([, key]) => key);
    expect(keys.every((key) => key.length > 0)).toBe(true);
    expect(new Set(keys).size).toBe(4);
  });

  it("fails when the email cannot be sent", async () => {
    const { emails, sendEmail } = setUp();
    sendEmail.mockRejectedValue(new Error("[resend] 500: Down"));

    await expect(
      emails.sendCode({ to: TO, code: "123456", purpose: "sign-in" })
    ).rejects.toThrow("[resend] 500: Down");
    await expect(emails.sendUseUsualSignIn({ to: TO })).rejects.toThrow(
      "[resend] 500: Down"
    );
  });
});
