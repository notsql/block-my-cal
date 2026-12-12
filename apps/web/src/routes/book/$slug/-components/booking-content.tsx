import { Card, CardContent } from "@bmc/ui/components/card";
import { BookingHeader } from "@/components/booking/booking-header";
import type { PublicEvent } from "@/components/booking/booking-types";
import { BookingBody } from "./booking-body";

export const BookingContent = ({
  event,
  localTimeZone,
}: {
  event: PublicEvent;
  localTimeZone: string;
}) => (
  // Visible overflow lets the form's Book bar stick to the screen's bottom edge.
  <Card className="w-full max-w-2xl gap-6 overflow-visible py-8">
    <BookingHeader event={event} />
    <CardContent className="px-6 sm:px-8">
      <BookingBody event={event} localTimeZone={localTimeZone} />
    </CardContent>
  </Card>
);
