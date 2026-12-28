import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";

import type { ScheduleRow } from "../../../-components/schedule/schedule-rows";
import { GuestNavLink } from "./guest-nav-link";

// Steps through the guests in the Responses page's own order.
export const GuestNav = ({
  eventId,
  guestId,
  rows,
}: {
  eventId: string;
  guestId: string;
  rows: ScheduleRow[];
}) => {
  const index = rows.findIndex(({ guest }) => guest.id === guestId);

  if (index === -1 || rows.length === 1) {
    return null;
  }

  return (
    <nav aria-label="Guests" className="-mr-2 flex items-center gap-1">
      <span className="text-muted-foreground mr-1 text-sm tabular-nums">
        {index + 1} of {rows.length}
      </span>
      <GuestNavLink
        eventId={eventId}
        guestId={rows[index - 1]?.guest.id}
        label="Previous guest"
      >
        <ChevronLeftIcon aria-hidden="true" />
      </GuestNavLink>
      <GuestNavLink
        eventId={eventId}
        guestId={rows[index + 1]?.guest.id}
        label="Next guest"
      >
        <ChevronRightIcon aria-hidden="true" />
      </GuestNavLink>
    </nav>
  );
};
