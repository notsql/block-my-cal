import { EventFormat, EventStatus } from "@bmc/models/event";
import { MemberRole } from "@bmc/models/event-member";
import { Badge } from "@bmc/ui/components/badge";
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemTitle,
} from "@bmc/ui/components/item";

import { formatDateRange } from "@/lib/format";

import type { EventListItem } from "./event-list-item";

const STATUS: Record<
  EventStatus,
  { label: string; variant: "default" | "outline" | "secondary" }
> = {
  [EventStatus.Draft]: { label: "Not open yet", variant: "outline" },
  [EventStatus.Open]: { label: "Taking bookings", variant: "default" },
  [EventStatus.Closed]: { label: "Closed", variant: "secondary" },
};

const FORMAT: Record<EventFormat, string> = {
  [EventFormat.Online]: "Online",
  [EventFormat.InPerson]: "In person",
  [EventFormat.Hybrid]: "Online and in person",
};

const ROLE: Record<MemberRole, string> = {
  [MemberRole.Organiser]: "Organiser",
  [MemberRole.Host]: "Host",
};

export const EventRow = ({ event }: { event: EventListItem }) => {
  const status = STATUS[event.status];

  return (
    <Item className="py-4" role="listitem" variant="outline">
      <ItemContent className="min-w-0 gap-1.5">
        <ItemTitle className="w-full">
          <h2 className="truncate text-base font-semibold">{event.name}</h2>
        </ItemTitle>
        <ItemDescription className="tabular-nums">
          {formatDateRange(event.startsOn, event.endsOn)}
          <span aria-hidden="true"> · </span>
          {event.slotMinutes}-min interviews
          <span aria-hidden="true"> · </span>
          {FORMAT[event.format]}
        </ItemDescription>
      </ItemContent>
      <ItemActions className="gap-3">
        <span className="text-muted-foreground text-sm">
          {ROLE[event.role]}
        </span>
        <Badge variant={status.variant}>{status.label}</Badge>
      </ItemActions>
    </Item>
  );
};
