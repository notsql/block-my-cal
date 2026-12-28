import { EventAccess } from "@bmc/models/event";
import { MemberRole } from "@bmc/models/event-member";
import {
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@bmc/ui/components/dialog";
import { Separator } from "@bmc/ui/components/separator";

import { BookingLink } from "./booking-link";
import type { EventDetail } from "./event-detail";
import { ShareAccess } from "./share-access";
import { ShareBookings } from "./share-bookings";
import { ShareView } from "./share-views";
import type { StatusAction } from "./use-status-action";

const WHO_CAN_BOOK: Record<EventAccess, string> = {
  [EventAccess.Open]: "Anyone with the link can book.",
  [EventAccess.InviteOnly]: "Only the guests you invite can book.",
};

// The booking link, whether it takes bookings and who can use it, in short.
export const ShareOverview = ({
  event,
  leftView,
  onOpenView,
  status,
}: {
  event: EventDetail;
  // The view just left, whose button takes focus back.
  leftView: ShareView | null;
  onOpenView: (view: ShareView) => void;
  status: StatusAction;
}) => {
  const isOrganiser = event.role === MemberRole.Organiser;
  const openClosingDate = () => {
    onOpenView(ShareView.ClosingDate);
  };
  const openAllowedEmails = () => {
    onOpenView(ShareView.AllowedEmails);
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>Share</DialogTitle>
        {/* An organiser's own choice says it below. */}
        {isOrganiser ? null : (
          <DialogDescription>{WHO_CAN_BOOK[event.access]}</DialogDescription>
        )}
      </DialogHeader>
      {/* Lets a long link shorten instead of widening the dialog on a phone. */}
      <div className="flex min-w-0 flex-col gap-6">
        <BookingLink event={event} />
        <Separator />
        <ShareBookings
          event={event}
          onChangeDate={openClosingDate}
          status={status}
          takesFocus={leftView === ShareView.ClosingDate}
        />
        {isOrganiser ? (
          <>
            <Separator />
            <ShareAccess
              event={event}
              onManageEmails={openAllowedEmails}
              takesFocus={leftView === ShareView.AllowedEmails}
            />
          </>
        ) : null}
      </div>
    </>
  );
};
