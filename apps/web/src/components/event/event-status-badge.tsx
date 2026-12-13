import { EventStatus } from "@bmc/models/event";
import { Badge } from "@bmc/ui/components/badge";
import { cn } from "@bmc/ui/lib/utils";

const STATUS: Record<
  EventStatus,
  { dot: string; label: string; variant: "default" | "outline" | "secondary" }
> = {
  [EventStatus.Draft]: {
    dot: "border-muted-foreground border",
    label: "Not open yet",
    variant: "outline",
  },
  [EventStatus.Open]: {
    dot: "bg-primary",
    label: "Taking bookings",
    variant: "default",
  },
  [EventStatus.Closed]: {
    dot: "bg-muted-foreground",
    label: "Closed",
    variant: "secondary",
  },
};

export const EventStatusBadge = ({ status }: { status: EventStatus }) => (
  <Badge variant={STATUS[status].variant}>{STATUS[status].label}</Badge>
);

// The same status as a dot and a line of small text, for a bar too tight for a badge.
export const EventStatusText = ({ status }: { status: EventStatus }) => (
  <span className="text-muted-foreground flex items-center gap-1.5 text-xs">
    <span
      aria-hidden="true"
      className={cn("size-1.5 rounded-full", STATUS[status].dot)}
    />
    {STATUS[status].label}
  </span>
);
