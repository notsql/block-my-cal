import { buttonVariants } from "@bmc/ui/components/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@bmc/ui/components/collapsible";
import { cn } from "@bmc/ui/lib/utils";
import { ChevronDownIcon } from "lucide-react";

import type { PublicEvent } from "@/components/booking/booking-types";

import { BookingSummary } from "./booking-summary";
import type { GuestBooking } from "./guest-booking-types";

// What the guest sent, folded away until they ask for it.
export const SentSummary = ({
  booking,
  event,
  timeZone,
}: {
  booking: GuestBooking;
  event: PublicEvent;
  timeZone: string;
}) => (
  <Collapsible>
    <CollapsibleTrigger
      className={cn(buttonVariants({ variant: "ghost" }), "group -ml-2.5")}
    >
      View what you sent
      <ChevronDownIcon
        aria-hidden="true"
        className="text-muted-foreground transition-transform group-data-panel-open:rotate-180"
      />
    </CollapsibleTrigger>
    <CollapsibleContent className="pt-3">
      <BookingSummary booking={booking} event={event} timeZone={timeZone} />
    </CollapsibleContent>
  </Collapsible>
);
