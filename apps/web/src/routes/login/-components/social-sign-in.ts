import { AuthProvider } from "@bmc/models/auth";

import { authAnswer, authErrorMessage } from "@/lib/auth-answer";
import { authClient } from "@/lib/auth-client";

import { GoogleLogo } from "./google-logo";
import { MicrosoftLogo } from "./microsoft-logo";

export const SOCIAL_PROVIDERS = [
  { provider: AuthProvider.Google, label: "Google", Logo: GoogleLogo },
  { provider: AuthProvider.Microsoft, label: "Microsoft", Logo: MicrosoftLogo },
] as const;

const loginUrl = (redirect?: string): string => {
  const url = new URL("/login", window.location.origin);

  if (redirect !== undefined) {
    url.searchParams.set("redirect", redirect);
  }

  return url.href;
};

// Sends the browser to the provider. Returns what to tell the visitor if that fails.
export const openProvider = async ({
  provider,
  redirect,
}: {
  provider: AuthProvider;
  redirect?: string;
}): Promise<string | null> => {
  const { error } = await authAnswer(
    authClient.signIn.social({
      provider,
      callbackURL: `${window.location.origin}${redirect ?? "/events"}`,
      errorCallbackURL: loginUrl(redirect),
      additionalParams: { prompt: "select_account" },
    })
  );

  return error === null ? null : authErrorMessage(error);
};
