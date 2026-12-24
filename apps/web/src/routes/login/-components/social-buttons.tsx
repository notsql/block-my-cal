import type { AuthProvider } from "@bmc/models/auth";
import { Button } from "@bmc/ui/components/button";
import { useEffect, useState } from "react";

import type { AuthMode } from "@/lib/auth-mode";

import { openProvider, SOCIAL_PROVIDERS } from "./social-sign-in";

export const SocialButtons = ({
  mode,
  redirect,
  onStart,
  onError,
}: {
  mode: AuthMode;
  redirect?: string;
  onStart: () => void;
  onError: (message: string) => void;
}) => {
  const [opening, setOpening] = useState<AuthProvider | null>(null);

  // Back from the provider can restore this page exactly as it was left, buttons disabled.
  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        setOpening(null);
      }
    };

    window.addEventListener("pageshow", handlePageShow);

    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  const handleClick = async (provider: AuthProvider) => {
    onStart();
    setOpening(provider);

    const failure = await openProvider({ provider, mode, redirect });

    // The browser is on its way to the provider, so the buttons stay as they are.
    if (failure === null) {
      return;
    }

    setOpening(null);
    onError(failure);
  };

  return (
    <div className="flex flex-col gap-3">
      {SOCIAL_PROVIDERS.map(({ provider, label, Logo }) => (
        <Button
          disabled={opening !== null}
          key={provider}
          onClick={() => handleClick(provider)}
          type="button"
          variant="outline"
        >
          <Logo />
          {opening === provider
            ? `Opening ${label}…`
            : `Continue with ${label}`}
        </Button>
      ))}
    </div>
  );
};
