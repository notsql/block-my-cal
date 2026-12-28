import { MemberRole } from "@bmc/models/event-member";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@bmc/ui/components/item";
import { cn } from "@bmc/ui/lib/utils";
import { Link } from "@tanstack/react-router";
import { ChevronRightIcon } from "lucide-react";

import { FORMAT_LABEL } from "@/components/event/event-labels";
import {
  EventStatusBadge,
  EventStatusText,
} from "@/components/event/event-status-badge";

import { useFormat } from "@/components/use-format";

import { EVENT_ROW_CLASS } from "./event-list-classes";
import type { EventListItem } from "./event-list-item";

const ROLE: Record<MemberRole, string> = {
  [MemberRole.Organiser]: "Organiser",
  [MemberRole.Host]: "Host",
};

export const EventRow = ({ event }: { event: EventListItem }) => {
  const { formatDateRange } = useFormat();

  return (
    <Item
      className={cn("hover:bg-muted/50 relative flex-nowrap", EVENT_ROW_CLASS)}
      role="listitem"
      variant="outline"
    >
      <ItemContent className="min-w-0 gap-1.5">
        <ItemTitle className="w-full min-w-0">
          <h2 className="truncate text-base font-semibold">
            {/* The link covers the whole row, so the row is one click target. */}
            <Link
              className="after:absolute after:inset-0"
              params={{ eventId: event.id }}
              to="/events/$eventId"
            >
              {event.name}
            </Link>
          </h2>
          <span className="max-sm:hidden">
            <EventStatusBadge status={event.status} />
          </span>
        </ItemTitle>
        {/* On a phone the status is a quiet line, so the name keeps the row. */}
        <span className="sm:hidden">
          <EventStatusText status={event.status} />
        </span>
        <ItemDescription className="tabular-nums">
          {formatDateRange(event.startsOn, event.endsOn)}
          <span aria-hidden="true"> · </span>
          {event.slotMinutes}-min interviews
          <span aria-hidden="true"> · </span>
          {FORMAT_LABEL[event.format]}
        </ItemDescription>
      </ItemContent>
      <ItemActions className="text-muted-foreground gap-3 text-sm">
        {ROLE[event.role]}
        <ChevronRightIcon aria-hidden="true" className="size-4" />
      </ItemActions>
    </Item>
  );
};
