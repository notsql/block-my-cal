import { buttonVariants } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";
import { Link } from "@tanstack/react-router";
import { UsersIcon } from "lucide-react";
import type { ReactNode } from "react";

import { SettingsEmpty } from "../../-components/settings-empty";
import { DisconnectButton } from "./disconnect-button";
import type { VideoChoice } from "./video-choices";

// An in-person event has no calls to make: says so, over the options it has but cannot use.
// A connected service can still be disconnected.
export const InPersonVideo = ({
  children,
  choices,
  eventId,
}: {
  children: ReactNode;
  choices: VideoChoice[];
  eventId: string;
}) => (
  // Both in one cell, which is as tall as the taller of the two.
  <div className="grid grid-cols-1 border-t">
    <div className="col-start-1 row-start-1 px-5 py-6 sm:px-8 md:py-8" inert>
      {children}
    </div>
    <SettingsEmpty
      action={
        <>
          <Link
            className={cn(buttonVariants({ variant: "outline" }))}
            params={{ eventId }}
            to="/events/$eventId/settings/interviews"
          >
            Change the format
          </Link>
          {choices.map(({ service }) =>
            service?.linked === undefined ? null : (
              <DisconnectButton
                eventId={eventId}
                key={service.kind}
                service={service}
              />
            )
          )}
        </>
      }
      className="bg-muted/80 col-start-1 row-start-1 border-t-0 py-10 backdrop-blur-sm"
      hint="In-person events have no video calls. Switch to Online or Hybrid to use them."
      icon={UsersIcon}
      title="This event is in person"
    />
  </div>
);
