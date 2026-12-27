import { EventAccess, EventStatus } from "@bmc/models/event";
import { MemberRole } from "@bmc/models/event-member";
import { Button } from "@bmc/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@bmc/ui/components/dialog";
import { Separator } from "@bmc/ui/components/separator";
import { Share2Icon } from "lucide-react";

import { BookingLink } from "./booking-link";
import type { EventDetail } from "./event-detail";
import { ShareDeadline } from "./share-deadline";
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
export const ShareDialog = ({ event }: { event: EventDetail }) => {
  const status = useStatusAction(event);

  return (
    <Dialog>
      {/* A phone keeps only the icon, leaving the bar's width to the event's name. */}
      <DialogTrigger
        aria-label="Share"
        render={<Button className="max-sm:size-9 max-sm:px-0" />}
      >
        <Share2Icon aria-hidden="true" />
        <span className="max-sm:hidden">Share</span>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Share</DialogTitle>
          <DialogDescription>{WHO_CAN_BOOK[event.access]}</DialogDescription>
        </DialogHeader>
        {/* Lets a long link shorten instead of widening the dialog on a phone. */}
        <div className="flex min-w-0 flex-col gap-6">
          <BookingLink event={event} />
          <Separator />
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-0.5">
              <p className="text-sm font-medium">Bookings</p>
              <p className="text-muted-foreground text-sm">
                {STATUS_NOTE[event.status]}
              </p>
            </div>
            <Button
              className="shrink-0"
              disabled={status.pending}
              onClick={status.run}
              variant={status.isOpen ? "outline" : "default"}
            >
              {status.label}
            </Button>
          </div>
          {event.role === MemberRole.Organiser ? (
            <>
              <Separator />
              <ShareDeadline event={event} />
            </>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
};
