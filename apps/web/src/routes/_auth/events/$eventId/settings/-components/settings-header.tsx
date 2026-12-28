import type { ReactNode } from "react";

import { SettingsBack } from "./settings-back";

// The top of a settings page's card: what the page is for, and what can be added to it.
export const SettingsHeader = ({
  action,
  children,
  description,
  eventId,
  id,
  title,
}: {
  action?: ReactNode;
  // Under the description.
  children?: ReactNode;
  description: ReactNode;
  eventId: string;
  id?: string;
  title: string;
}) => (
  <>
    <SettingsBack eventId={eventId} />
    <div className="flex items-start justify-between gap-4 px-5 py-6 sm:px-8 md:pt-8">
      <div className="flex min-w-0 flex-col gap-1">
        <h2
          className="text-2xl font-semibold tracking-tight wrap-break-word"
          id={id}
        >
          {title}
        </h2>
        <p className="text-muted-foreground text-pretty">{description}</p>
        {children}
      </div>
      {action}
    </div>
  </>
);
