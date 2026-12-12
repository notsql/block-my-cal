import { EventMode } from "@bmc/models/event";
import {
  CardDescription,
  CardHeader,
  CardTitle,
} from "@bmc/ui/components/card";
import { FORMAT_LABEL } from "@/components/event/event-labels";
import { formatDateRange, formatDateTime } from "@/lib/format";
import { zoneName } from "@/lib/zone-name";
import type { PublicEvent } from "./booking-types";

export const BookingHeader = ({ event }: { event: PublicEvent }) => {
  const deadline =
    event.mode === EventMode.Bulk && event.bulkDeadline !== null
      ? formatDateTime(event.bulkDeadline, event.timeZone)
      : null;

  const details = [
    formatDateRange(event.startsOn, event.endsOn),
    `${event.slotMinutes}-minute meetings`,
    FORMAT_LABEL[event.format],
    zoneName(event.timeZone, "short"),
    ...(deadline === null ? [] : [`Choices close ${deadline}`]),
  ];

  return (
    <CardHeader className="gap-2 px-6 sm:px-8">
      <CardTitle>
        <h1 className="text-2xl font-semibold tracking-tight text-balance">
          {event.name}
        </h1>
      </CardTitle>
      <CardDescription className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm tabular-nums">
        {details.map((detail, index) => (
          <span className="flex items-center gap-2" key={detail}>
            {index === 0 ? null : <span aria-hidden="true">·</span>}
            {detail}
          </span>
        ))}
      </CardDescription>
    </CardHeader>
  );
};
