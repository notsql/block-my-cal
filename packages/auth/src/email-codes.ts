import type { GenericEndpointContext } from "@better-auth/core";
import { AuthProvider } from "@bmc/models/auth";
import type { BetterAuthPlugin } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { emailOTP } from "better-auth/plugins/email-otp";

import type { AuthEmails } from "./auth-emails";

const CODE_LASTS_SECONDS = 10 * 60;
const WRONG_ATTEMPTS = 3;

const CodeType = {
  SignIn: "sign-in",
  Verify: "email-verification",
} as const;

const SENDABLE_TYPES: ReadonlySet<unknown> = new Set(Object.values(CodeType));

const LINKABLE_PROVIDERS: ReadonlySet<string> = new Set(
  Object.values(AuthProvider)
);

// The plugin's routes nothing here uses.
export const UNUSED_CODE_PATHS = [
  "/email-otp/request-password-reset",
  "/forget-password/email-otp",
  "/email-otp/reset-password",
  "/email-otp/check-verification-otp",
  "/email-otp/request-email-change",
  "/email-otp/change-email",
];

// Signing in with a code deletes every account linked to an unverified user, so somebody who
// would lose a Google or Microsoft account that way has to verify the address first.
const wouldLoseAccounts = async (
  ctx: GenericEndpointContext,
  email: string
): Promise<boolean> => {
  const found = await ctx.context.internalAdapter.findUserByEmail(email, {
    includeAccounts: true,
  });

  if (!found || found.user.emailVerified) {
    return false;
  }

  return found.accounts.some(({ providerId }) =>
    LINKABLE_PROVIDERS.has(providerId)
  );
};

const emailCode = async (
  emails: AuthEmails,
  message: { email: string; otp: string; type: string },
  ctx: GenericEndpointContext
): Promise<void> => {
  const to = message.email;

  if (message.type === CodeType.Verify) {
    await emails.sendCode({ to, code: message.otp, purpose: "verify" });
    return;
  }

  if (await wouldLoseAccounts(ctx, to)) {
    await emails.sendUseUsualSignIn({ to });
    return;
  }

  await emails.sendCode({ to, code: message.otp, purpose: "sign-in" });
};

export const emailCodes = (emails: AuthEmails) =>
  emailOTP({
    expiresIn: CODE_LASTS_SECONDS,
    allowedAttempts: WRONG_ATTEMPTS,
    storeOTP: "hashed",
    sendVerificationOTP: async (message, ctx) => {
      if (!ctx) {
        throw new Error("[auth] A code can only be sent from a request");
      }

      try {
        await emailCode(emails, message, ctx);
      } catch (error) {
        throw new APIError("INTERNAL_SERVER_ERROR", {
          message: "We couldn't send the email. Try again.",
          // Logged by Better Auth, and left out of the response.
          cause: error,
        });
      }
    },
  });

// Better Auth logs a failed send and answers as though it had worked; this lets it fail.
export const reportFailedSends = {
  id: "report-failed-sends",
  init: () => ({
    context: {
      runInBackgroundOrAwait: async (sending: unknown): Promise<void> => {
        await sending;
      },
    },
  }),
} satisfies BetterAuthPlugin;

export const guardEmailCodes = createAuthMiddleware(async (ctx) => {
  if (ctx.path === "/email-otp/send-verification-otp") {
    if (!SENDABLE_TYPES.has(ctx.body?.type)) {
      throw new APIError("BAD_REQUEST", { message: "Invalid OTP type" });
    }

    return;
  }

  if (ctx.path !== "/sign-in/email-otp") {
    return;
  }

  const email: unknown = ctx.body?.email;

  if (typeof email !== "string" || !(await wouldLoseAccounts(ctx, email))) {
    return;
  }

  // A code can predate the linked account. No code matches an empty one, so the plugin refuses
  // it, and counts the attempt, exactly as it would any wrong code.
  return { context: { body: { ...ctx.body, otp: "" } } };
});
