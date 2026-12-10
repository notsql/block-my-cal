import { EventMode } from "@bmc/models/event";
import {
  CardDescription,
  CardHeader,
  CardTitle,
} from "@bmc/ui/components/card";
import { FORMAT_LABEL } from "@/components/event/event-labels";
import { formatDateRange, formatDateTime } from "@/lib/format";
import type { PublicEvent } from "./booking-types";

export const BookingHeader = ({ event }: { event: PublicEvent }) => {
  const deadline =
    event.mode === EventMode.Bulk && event.bulkDeadline !== null
      ? formatDateTime(event.bulkDeadline, event.timeZone)
      : null;

  return (
    <CardHeader className="gap-2 px-6 sm:px-8">
      <CardTitle>
        <h1 className="text-2xl font-semibold tracking-tight text-balance">
          {event.name}
        </h1>
      </CardTitle>
      <CardDescription className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
        <span className="tabular-nums">
          {formatDateRange(event.startsOn, event.endsOn)}
        </span>
        <span>{FORMAT_LABEL[event.format]}</span>
        {deadline === null ? null : (
          <span className="tabular-nums">Choices close {deadline}</span>
        )}
      </CardDescription>
    </CardHeader>
  );
};
