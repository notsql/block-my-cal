import { EventStatus } from "@bmc/models/event";
import { Badge } from "@bmc/ui/components/badge";

const STATUS: Record<
  EventStatus,
  { label: string; variant: "default" | "outline" | "secondary" }
> = {
  [EventStatus.Draft]: { label: "Not open yet", variant: "outline" },
  [EventStatus.Open]: { label: "Taking bookings", variant: "default" },
  [EventStatus.Closed]: { label: "Closed", variant: "secondary" },
};

export const EventStatusBadge = ({ status }: { status: EventStatus }) => (
  <Badge variant={STATUS[status].variant}>{STATUS[status].label}</Badge>
);
