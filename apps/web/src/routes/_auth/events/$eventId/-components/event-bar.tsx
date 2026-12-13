import { buttonVariants } from "@bmc/ui/components/button";
import { Link } from "@tanstack/react-router";
import { ArrowLeftIcon } from "lucide-react";

import {
  EventStatusBadge,
  EventStatusText,
} from "@/components/event/event-status-badge";
import UserMenu from "@/components/user-menu";
import { WithTooltip } from "@/components/with-tooltip";

import { CollaboratorsDialog } from "./collaborators/collaborators-dialog";
import type { EventDetail } from "./event-detail";
import { EventTabs } from "./event-tabs";
import { SharePopover } from "./share-popover";

// The event's own app bar: its name, its tabs in the middle, then who runs it and sharing.
export const EventBar = ({
  event,
  userId,
}: {
  event: EventDetail;
  userId: string;
}) => (
  <header className="bg-background sticky top-0 z-30 border-b">
    <div className="flex w-full flex-wrap items-center gap-x-2 px-3 sm:px-4">
      <div className="flex h-14 min-w-0 flex-1 items-center gap-2">
        <WithTooltip label="My events">
          <Link
            aria-label="My events"
            className={buttonVariants({ size: "icon", variant: "ghost" })}
            to="/events"
          >
            <ArrowLeftIcon aria-hidden="true" />
          </Link>
        </WithTooltip>
        {/* On a phone the status sits under the name as a quiet line, so the name keeps the row. */}
        <div className="flex min-w-0 flex-col sm:flex-row sm:items-center sm:gap-2">
          <h1 className="truncate text-base font-semibold tracking-tight sm:text-lg">
            {event.name}
          </h1>
          <span className="max-sm:hidden">
            <EventStatusBadge status={event.status} />
          </span>
          <span className="sm:hidden">
            <EventStatusText status={event.status} />
          </span>
        </div>
      </div>
      <div className="order-last w-full md:order-none md:w-auto">
        <EventTabs event={event} />
      </div>
      <div className="flex h-14 items-center justify-end gap-2 md:flex-1">
        <CollaboratorsDialog eventId={event.id} userId={userId} />
        <SharePopover event={event} />
        <div className="hidden sm:block">
          <UserMenu />
        </div>
      </div>
    </div>
  </header>
);
