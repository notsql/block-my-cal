import { AuthProvider } from "@bmc/models/auth";

import { authClient } from "@/lib/auth-client";
import type { AuthMode } from "@/lib/auth-mode";

import { GoogleLogo } from "./google-logo";
import { MicrosoftLogo } from "./microsoft-logo";
import { UNREACHABLE } from "./sign-in-errors";

export const SOCIAL_PROVIDERS = [
  { provider: AuthProvider.Google, label: "Google", Logo: GoogleLogo },
  { provider: AuthProvider.Microsoft, label: "Microsoft", Logo: MicrosoftLogo },
] as const;

const loginUrl = (mode: AuthMode, redirect?: string): string => {
  const url = new URL("/login", window.location.origin);
  url.searchParams.set("mode", mode);

  if (redirect !== undefined) {
    url.searchParams.set("redirect", redirect);
  }

  return url.href;
};

// Sends the browser to the provider. Returns what to tell the visitor if that fails.
export const openProvider = async ({
  provider,
  mode,
  redirect,
}: {
  provider: AuthProvider;
  mode: AuthMode;
  redirect?: string;
}): Promise<string | null> => {
  try {
    const { error } = await authClient.signIn.social({
      provider,
      callbackURL: `${window.location.origin}${redirect ?? "/events"}`,
      errorCallbackURL: loginUrl(mode, redirect),
      additionalParams: { prompt: "select_account" },
    });

    return error ? error.message || UNREACHABLE : null;
  } catch {
    return UNREACHABLE;
  }
};
