import { MemberRole } from "@bmc/models/event-member";
import { buttonVariants } from "@bmc/ui/components/button";
import { Link } from "@tanstack/react-router";

import type { EventDetail } from "../../-components/event-detail";

const LINK_CLASS = buttonVariants({
  className:
    "text-muted-foreground aria-[current=page]:bg-muted aria-[current=page]:text-foreground shrink-0 justify-start md:w-full",
  variant: "ghost",
});

export const SettingsNav = ({ event }: { event: EventDetail }) => (
  <nav aria-label="Settings" className="flex gap-1 overflow-x-auto md:flex-col">
    <Link
      activeOptions={{ exact: true }}
      className={LINK_CLASS}
      params={{ eventId: event.id }}
      to="/events/$eventId/settings"
    >
      General
    </Link>
    <Link
      className={LINK_CLASS}
      params={{ eventId: event.id }}
      to="/events/$eventId/settings/interviews"
    >
      Interviews
    </Link>
    <Link
      className={LINK_CLASS}
      params={{ eventId: event.id }}
      to="/events/$eventId/settings/booking"
    >
      Booking
    </Link>
    <Link
      className={LINK_CLASS}
      params={{ eventId: event.id }}
      to="/events/$eventId/settings/teams"
    >
      Teams
    </Link>
    {event.role === MemberRole.Organiser ? (
      <Link
        className={LINK_CLASS}
        params={{ eventId: event.id }}
        to="/events/$eventId/settings/rooms"
      >
        Rooms
      </Link>
    ) : null}
    {event.role === MemberRole.Organiser ? (
      <Link
        className={LINK_CLASS}
        params={{ eventId: event.id }}
        to="/events/$eventId/settings/connectors"
      >
        Connectors
      </Link>
    ) : null}
  </nav>
);
