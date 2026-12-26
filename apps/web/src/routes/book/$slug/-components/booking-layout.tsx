import { CardContent } from "@bmc/ui/components/card";
import type { ReactNode } from "react";

import { BookingHeader } from "@/components/booking/booking-header";
import type { PublicEvent } from "@/components/booking/booking-types";

// What fills the booking card: the event's header, then the part the guest is at.
export const BookingLayout = ({
  children,
  event,
  showsDetails = true,
}: {
  children: ReactNode;
  event: PublicEvent;
  showsDetails?: boolean;
}) => (
  <>
    <BookingHeader event={event} showsDetails={showsDetails} />
    <CardContent className="px-4 sm:px-8">{children}</CardContent>
  </>
);
