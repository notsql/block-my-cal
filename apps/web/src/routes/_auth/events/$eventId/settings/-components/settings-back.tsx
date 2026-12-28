import { Link } from "@tanstack/react-router";
import { ChevronLeftIcon } from "lucide-react";

import { BACK_LINK_CLASS } from "@/components/back-link-class";

import { useWideSettings } from "./use-wide-settings";

// On a phone each settings page leads back to the list of them; wider, the side nav does.
export const SettingsBack = ({ eventId }: { eventId: string }) => {
  const wide = useWideSettings();

  if (wide) {
    return null;
  }

  return (
    <div className="flex border-b px-5 py-2 sm:px-8">
      <Link
        className={BACK_LINK_CLASS}
        params={{ eventId }}
        to="/events/$eventId/settings"
      >
        <ChevronLeftIcon aria-hidden="true" />
        Settings
      </Link>
    </div>
  );
};
