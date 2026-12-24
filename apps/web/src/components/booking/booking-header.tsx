import { EventMode } from "@bmc/models/event";
import {
  CardDescription,
  CardHeader,
  CardTitle,
} from "@bmc/ui/components/card";
import { FORMAT_LABEL } from "@/components/event/event-labels";
import { useFormat } from "@/components/use-format";
import { zoneName } from "@/lib/zone-name";
import type { PublicEvent } from "./booking-types";

interface BookingHeaderProps {
  event: PublicEvent;
  titleAs?: "h1" | "p";
}

export const BookingHeader = ({
  event,
  titleAs: Title = "h1",
}: BookingHeaderProps) => {
  const { formatDateRange, formatDateTime } = useFormat();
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
    <CardHeader className="gap-2 px-4 sm:px-8">
      <CardTitle>
        <Title className="text-2xl font-semibold tracking-tight text-balance">
          {event.name}
        </Title>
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
