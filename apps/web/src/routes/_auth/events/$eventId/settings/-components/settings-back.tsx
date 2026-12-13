import { buttonVariants } from "@bmc/ui/components/button";
import { Link } from "@tanstack/react-router";
import { ChevronLeftIcon } from "lucide-react";

import { useWideSettings } from "./use-wide-settings";

// On a phone each settings page leads back to the list of them; wider, the side nav does.
export const SettingsBack = ({ eventId }: { eventId: string }) => {
  const wide = useWideSettings();

  if (wide) {
    return null;
  }

  return (
    <Link
      className={buttonVariants({
        className: "text-muted-foreground -ml-2.5 self-start",
        size: "sm",
        variant: "ghost",
      })}
      params={{ eventId }}
      to="/events/$eventId/settings"
    >
      <ChevronLeftIcon aria-hidden="true" />
      Settings
    </Link>
  );
};
