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
import { FORMAT_LABEL } from "@/components/event/event-labels";
import { EventStatusBadge } from "@/components/event/event-status-badge";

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
      className={cn("hover:bg-muted/50 relative", EVENT_ROW_CLASS)}
      role="listitem"
      variant="outline"
    >
      <ItemContent className="min-w-0 basis-full gap-1.5 sm:basis-0">
        <ItemTitle className="w-full">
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
        </ItemTitle>
        <ItemDescription className="tabular-nums">
          {formatDateRange(event.startsOn, event.endsOn)}
          <span aria-hidden="true"> · </span>
          {event.slotMinutes}-min interviews
          <span aria-hidden="true"> · </span>
          {FORMAT_LABEL[event.format]}
        </ItemDescription>
      </ItemContent>
      <ItemActions className="gap-3">
        <span className="text-muted-foreground text-sm">
          {ROLE[event.role]}
        </span>
        <EventStatusBadge status={event.status} />
      </ItemActions>
    </Item>
  );
};
