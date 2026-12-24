import { Button } from "@bmc/ui/components/button";
import { useState } from "react";

import { CodeForm } from "@/components/form/code-form";
import { FormAlert } from "@/components/form/form-alert";
import type { AuthFailure } from "@/lib/auth-answer";
import { authAnswer } from "@/lib/auth-answer";
import { authClient } from "@/lib/auth-client";
import { sendCode } from "@/lib/send-code";

export const VerifyEmail = ({
  email,
  onVerified,
}: {
  email: string;
  onVerified: () => void;
}) => {
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const send = () => sendCode(email, "email-verification");

  const sendFirst = async () => {
    setSendError(null);
    setSending(true);

    const failure = await send();

    setSending(false);
    setSent(failure === null);
    setSendError(failure);
  };

  const verify = async (otp: string): Promise<AuthFailure | null> => {
    const { error } = await authAnswer(
      authClient.emailOtp.verifyEmail({ email, otp })
    );

    if (error !== null) {
      return error;
    }

    onVerified();

    return null;
  };

  return (
    <>
      <p className="text-muted-foreground text-sm text-pretty">
        Verify it to sign in with an emailed code.
      </p>
      {sent ? (
        <>
          <p className="text-muted-foreground text-sm text-pretty">
            We sent a code to{" "}
            <span className="text-foreground font-medium break-all">
              {email}
            </span>
            . It lasts 10 minutes.
          </p>
          <CodeForm
            label="Verify"
            onResend={send}
            onSubmit={verify}
            pendingLabel="Verifying…"
          />
        </>
      ) : (
        <>
          <FormAlert message={sendError} />
          <Button disabled={sending} onClick={sendFirst} type="button">
            {sending ? "Sending code…" : "Verify email"}
          </Button>
        </>
      )}
    </>
  );
};
