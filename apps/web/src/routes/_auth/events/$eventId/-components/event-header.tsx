import { buttonVariants } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";
import { Link } from "@tanstack/react-router";
import { ChevronLeftIcon } from "lucide-react";

import { FORMAT_LABEL } from "@/components/event/event-labels";
import { EventStatusBadge } from "@/components/event/event-status-badge";
import { formatDateRange } from "@/lib/format";

import type { EventDetail } from "./event-detail";
import { StatusButton } from "./status-button";

export const EventHeader = ({ event }: { event: EventDetail }) => (
  <div className="flex flex-col gap-4">
    <Link
      className={cn(
        buttonVariants({ variant: "ghost", size: "sm" }),
        "text-muted-foreground -ml-2.5 self-start px-2.5"
      )}
      to="/events"
    >
      <ChevronLeftIcon aria-hidden="true" />
      My events
    </Link>
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            {event.name}
          </h1>
          <EventStatusBadge status={event.status} />
        </div>
        <p className="text-muted-foreground text-base tabular-nums">
          {formatDateRange(event.startsOn, event.endsOn)}
          <span aria-hidden="true"> · </span>
          {event.slotMinutes}-min interviews
          <span aria-hidden="true"> · </span>
          {FORMAT_LABEL[event.format]}
          <span aria-hidden="true"> · </span>
          {event.timeZone}
        </p>
      </div>
      <StatusButton event={event} />
    </div>
  </div>
);
