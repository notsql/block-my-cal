import { FORMAT_LABEL } from "@/components/event/event-labels";
import { formatDateRange } from "@/lib/format";

import type { EventDetail } from "./event-detail";

export const EventSummary = ({ event }: { event: EventDetail }) => (
  <p className="text-muted-foreground text-sm tabular-nums">
    {formatDateRange(event.startsOn, event.endsOn)}
    <span aria-hidden="true"> · </span>
    {event.slotMinutes}-min interviews
    <span aria-hidden="true"> · </span>
    {FORMAT_LABEL[event.format]}
    <span aria-hidden="true"> · </span>
    {event.timeZone}
  </p>
);
