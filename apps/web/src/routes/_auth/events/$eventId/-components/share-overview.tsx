import { EventAccess } from "@bmc/models/event";
import { MemberRole } from "@bmc/models/event-member";
import {
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@bmc/ui/components/dialog";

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
      {/* Both run to the dialog's edges, and let a long link shorten instead of widening it. */}
      <div className="bg-muted/50 -mx-6 min-w-0 border-y px-6 py-4">
        <BookingLink event={event} />
      </div>
      <div className="-mx-6 -my-6 flex min-w-0 flex-col divide-y *:px-6 *:py-4">
        <ShareBookings
          event={event}
          onChangeDate={openClosingDate}
          status={status}
          takesFocus={leftView === ShareView.ClosingDate}
        />
        {isOrganiser ? (
          <ShareAccess
            event={event}
            onManageEmails={openAllowedEmails}
            takesFocus={leftView === ShareView.AllowedEmails}
          />
        ) : null}
      </div>
    </>
  );
};
