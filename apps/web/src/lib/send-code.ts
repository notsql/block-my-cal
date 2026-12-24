import { authAnswer, authErrorMessage } from "@/lib/auth-answer";
import { authClient } from "@/lib/auth-client";

// Emails a code. Returns what to tell the person if that fails.
export const sendCode = async (
  email: string,
  type: "email-verification" | "sign-in"
): Promise<string | null> => {
  const { error } = await authAnswer(
    authClient.emailOtp.sendVerificationOtp({ email, type })
  );

  return error === null ? null : authErrorMessage(error);
};
