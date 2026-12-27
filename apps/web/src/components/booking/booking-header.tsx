import {
  CardDescription,
  CardHeader,
  CardTitle,
} from "@bmc/ui/components/card";

import { useFormat } from "@/components/use-format";

import type { PublicEvent } from "./booking-types";
import { closingText } from "./closing-text";

interface BookingHeaderProps {
  event: PublicEvent;
  titleAs?: "h1" | "p";
}

export const BookingHeader = ({
  event,
  titleAs: Title = "h1",
}: BookingHeaderProps) => {
  const format = useFormat();
  const closing = closingText(event, new Date(), format);

  return (
    <CardHeader className="px-4 sm:px-8">
      <CardTitle>
        <Title className="text-2xl font-semibold tracking-tight text-balance">
          {event.name}
        </Title>
      </CardTitle>
      {closing === null ? null : (
        <CardDescription className="tabular-nums">{closing}</CardDescription>
      )}
    </CardHeader>
  );
};
