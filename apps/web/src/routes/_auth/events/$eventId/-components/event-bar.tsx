import { buttonVariants } from "@bmc/ui/components/button";
import { Link } from "@tanstack/react-router";
import { ArrowLeftIcon } from "lucide-react";

import { EventStatusBadge } from "@/components/event/event-status-badge";
import UserMenu from "@/components/user-menu";
import { WithTooltip } from "@/components/with-tooltip";

import { CollaboratorsDialog } from "./collaborators/collaborators-dialog";
import type { EventDetail } from "./event-detail";
import { EventTabs } from "./event-tabs";
import { SharePopover } from "./share-popover";

// The event's own app bar: its name, who runs it, sharing, then its tabs.
export const EventBar = ({
  event,
  userId,
}: {
  event: EventDetail;
  userId: string;
}) => (
  <header className="bg-background sticky top-0 z-30 border-b">
    <div className="flex h-14 w-full items-center gap-2 px-3 sm:px-4">
      <WithTooltip label="My events">
        <Link
          aria-label="My events"
          className={buttonVariants({ size: "icon", variant: "ghost" })}
          to="/events"
        >
          <ArrowLeftIcon aria-hidden="true" />
        </Link>
      </WithTooltip>
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <h1 className="truncate text-base font-semibold tracking-tight sm:text-lg">
          {event.name}
        </h1>
        <EventStatusBadge status={event.status} />
      </div>
      <CollaboratorsDialog eventId={event.id} userId={userId} />
      <SharePopover event={event} />
      <div className="hidden sm:block">
        <UserMenu />
      </div>
    </div>
    <EventTabs event={event} />
  </header>
);
