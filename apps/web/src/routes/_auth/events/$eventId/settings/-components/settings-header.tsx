import { cn } from "@bmc/ui/lib/utils";
import type { ReactNode } from "react";

import { SettingsBack } from "./settings-back";
import type { SettingsTitle } from "./settings-title-class";
import { SETTINGS_TITLE_CLASS } from "./settings-title-class";

// The top of a settings page's card: what the page is for, and what can be added to it.
export const SettingsHeader = ({
  action,
  description,
  eventId,
  id,
  title,
}: {
  action?: ReactNode;
  description: ReactNode;
  eventId: string;
  id?: string;
  title: SettingsTitle;
}) => (
  <>
    <SettingsBack eventId={eventId} />
    <div className="flex items-start justify-between gap-4 px-5 py-6 sm:px-8 md:pt-8">
      <div className="flex min-w-0 flex-col gap-1">
        <h2
          className={cn(
            "text-2xl font-semibold tracking-tight wrap-break-word max-md:w-fit",
            SETTINGS_TITLE_CLASS[title]
          )}
          id={id}
        >
          {title}
        </h2>
        <p className="text-muted-foreground text-pretty">{description}</p>
      </div>
      {action}
    </div>
  </>
);
