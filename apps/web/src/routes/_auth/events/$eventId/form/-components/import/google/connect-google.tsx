import { AuthProvider, GOOGLE_SHEETS_SCOPE } from "@bmc/models/auth";
import { Button } from "@bmc/ui/components/button";
import { useState } from "react";
import { toast } from "sonner";

import { FormAlert } from "@/components/form/form-alert";
import { authClient } from "@/lib/auth-client";

import { ImportSource } from "../import-source";

export const ConnectGoogle = ({
  eventId,
  refused = false,
}: {
  eventId: string;
  // Google has just turned down the access there was.
  refused?: boolean;
}) => {
  const [opening, setOpening] = useState(false);

  const connect = async () => {
    const page = `${window.location.origin}/events/${eventId}/form?import=${ImportSource.Google}`;

    setOpening(true);
    await authClient.linkSocial(
      {
        provider: AuthProvider.Google,
        scopes: [GOOGLE_SHEETS_SCOPE],
        callbackURL: page,
        errorCallbackURL: page,
      },
      {
        onError: () => {
          setOpening(false);
          toast.error("We couldn't open Google. Try again.");
        },
      }
    );
  };

  return (
    <div className="flex flex-col items-start gap-4">
      <FormAlert
        message={refused ? "Google didn't let us read that form." : null}
      />
      <p className="text-muted-foreground text-sm">
        Importing needs access to Google. notcal sees only the form you pick,
        and nothing else in your Drive.
      </p>
      <Button disabled={opening} onClick={connect} type="button">
        Connect Google
      </Button>
    </div>
  );
};
