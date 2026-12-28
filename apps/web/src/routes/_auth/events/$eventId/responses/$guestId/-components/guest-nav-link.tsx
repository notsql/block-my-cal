import { buttonVariants } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { WithTooltip } from "@/components/with-tooltip";

import { keepView } from "../../../-components/schedule/schedule-view";

export const GuestNavLink = ({
  children,
  eventId,
  guestId,
  label,
}: {
  // The icon.
  children: ReactNode;
  eventId: string;
  // Undefined when there is nobody that way.
  guestId: string | undefined;
  label: string;
}) => (
  <WithTooltip label={label}>
    <Link
      aria-label={label}
      className={cn(
        buttonVariants({ size: "icon-sm", variant: "ghost" }),
        "aria-disabled:pointer-events-none aria-disabled:opacity-50"
      )}
      disabled={guestId === undefined}
      from="/events/$eventId/responses/$guestId/"
      // A disabled link still builds its path, so it needs a real guest: the one on show.
      params={guestId === undefined ? true : { eventId, guestId }}
      search={keepView}
      to="/events/$eventId/responses/$guestId"
    >
      {children}
    </Link>
  </WithTooltip>
);
