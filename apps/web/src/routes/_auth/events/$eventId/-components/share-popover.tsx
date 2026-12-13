import { EventAccess, EventStatus } from "@bmc/models/event";
import { Button } from "@bmc/ui/components/button";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@bmc/ui/components/popover";
import { Separator } from "@bmc/ui/components/separator";
import { Share2Icon } from "lucide-react";

import { BookingLink } from "./booking-link";
import type { EventDetail } from "./event-detail";
import { OpenAnywayDialog } from "./open-anyway-dialog";
import { useStatusAction } from "./use-status-action";

const WHO_CAN_BOOK: Record<EventAccess, string> = {
  [EventAccess.Open]: "Anyone with the link can book.",
  [EventAccess.InviteOnly]: "Only the guests you invite can book.",
};

const STATUS_NOTE: Record<EventStatus, string> = {
  [EventStatus.Draft]: "Guests can't book until you open the event.",
  [EventStatus.Open]: "Guests can book now.",
  [EventStatus.Closed]: "No new bookings until you reopen.",
};

// The booking link and whether it takes bookings, in one place.
export const SharePopover = ({ event }: { event: EventDetail }) => {
  const status = useStatusAction(event);

  return (
    <>
      <Popover>
        {/* A phone keeps only the icon, leaving the bar's width to the event's name. */}
        <PopoverTrigger
          aria-label="Share"
          render={<Button className="max-sm:size-9 max-sm:px-0" />}
        >
          <Share2Icon aria-hidden="true" />
          <span className="max-sm:hidden">Share</span>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-80 gap-0 p-0 sm:w-96">
          <div className="flex flex-col gap-3 p-4">
            <PopoverHeader>
              <PopoverTitle className="text-base font-semibold tracking-tight">
                Share
              </PopoverTitle>
              <PopoverDescription>
                {WHO_CAN_BOOK[event.access]}
              </PopoverDescription>
            </PopoverHeader>
            <BookingLink event={event} />
          </div>
          <Separator />
          <div className="flex items-center justify-between gap-3 p-4">
            <div className="flex min-w-0 flex-col gap-0.5">
              <p className="text-sm font-medium">Bookings</p>
              <p className="text-muted-foreground text-sm">
                {STATUS_NOTE[event.status]}
              </p>
            </div>
            <Button
              className="shrink-0"
              disabled={status.disabled}
              onClick={status.run}
              variant={status.isOpen ? "outline" : "default"}
            >
              {status.label}
            </Button>
          </div>
        </PopoverContent>
      </Popover>
      <OpenAnywayDialog {...status.confirm} />
    </>
  );
};
