import { CodeForm } from "@/components/form/code-form";
import { MessageCard } from "@/components/message-card";
import type { AuthFailure } from "@/lib/auth-answer";
import { authAnswer } from "@/lib/auth-answer";
import { authClient } from "@/lib/auth-client";
import { sendCode } from "@/lib/send-code";

import type { LoginStepProps } from "./login-steps";
import { LoginStep } from "./login-steps";
import { useEnterApp } from "./use-enter-app";

export const CodeStep = ({ email, onStep, redirect }: LoginStepProps) => {
  const enterApp = useEnterApp(redirect);

  const signIn = async (otp: string): Promise<AuthFailure | null> => {
    const { data, error } = await authAnswer(
      authClient.signIn.emailOtp({ email, otp })
    );

    if (error !== null) {
      return error;
    }

    enterApp(data.user);

    return null;
  };

  return (
    <MessageCard
      description={
        <>
          We sent a code to{" "}
          <span className="text-foreground font-medium break-all">{email}</span>
          . It lasts 10 minutes. If no code came, the email explains how to sign
          in.
        </>
      }
      title="Check your email"
    >
      <CodeForm
        label="Sign in"
        onChangeEmail={() => onStep(LoginStep.Email, email)}
        onResend={() => sendCode(email, "sign-in")}
        onSubmit={signIn}
        pendingLabel="Signing in…"
      />
    </MessageCard>
  );
};
