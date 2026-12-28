import { CardContent } from "@bmc/ui/components/card";
import type { ReactNode } from "react";

import { BookingHeader } from "./booking-header";
import type { PublicEvent } from "./booking-types";

// What fills the booking card: the event's header, then the part the guest is at.
export const BookingLayout = ({
  children,
  event,
}: {
  children: ReactNode;
  event: PublicEvent;
}) => (
  <>
    <BookingHeader event={event} />
    <CardContent className="px-4 sm:px-8">{children}</CardContent>
  </>
);
