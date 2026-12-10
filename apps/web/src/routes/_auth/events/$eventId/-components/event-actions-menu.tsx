import { EventAccess } from "@bmc/models/event";
import { MemberRole } from "@bmc/models/event-member";
import { Button } from "@bmc/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@bmc/ui/components/dropdown-menu";
import { EllipsisVerticalIcon } from "lucide-react";
import { useState } from "react";

import { WithTooltip } from "@/components/with-tooltip";

import { bookingUrl, copyBookingLink } from "./copy-booking-link";
import { DeleteEventDialog } from "./delete-event-dialog";
import type { EventDetail } from "./event-detail";
import { OpenAnywayDialog } from "./open-anyway-dialog";
import { useStatusAction } from "./use-status-action";

// Everything you can do to the event as a whole, behind one button.
export const EventActionsMenu = ({ event }: { event: EventDetail }) => {
  const status = useStatusAction(event);
  const [deleting, setDeleting] = useState(false);
  const canDelete = event.role === MemberRole.Organiser;
  const hasPublicLink = event.access === EventAccess.Open;

  const copy = async () => {
    await copyBookingLink(bookingUrl(event.publicSlug));
  };
  const askToDelete = () => {
    setDeleting(true);
  };

  return (
    <>
      <DropdownMenu>
        <WithTooltip label="Event actions">
          <DropdownMenuTrigger
            render={
              <Button aria-label="Event actions" size="icon" variant="ghost" />
            }
          >
            <EllipsisVerticalIcon aria-hidden="true" />
          </DropdownMenuTrigger>
        </WithTooltip>
        <DropdownMenuContent align="end" className="min-w-52">
          <DropdownMenuGroup>
            <DropdownMenuItem disabled={status.disabled} onClick={status.run}>
              {status.label}
            </DropdownMenuItem>
            {hasPublicLink ? (
              <DropdownMenuItem onClick={copy}>
                Copy booking link
              </DropdownMenuItem>
            ) : null}
          </DropdownMenuGroup>
          {canDelete ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={askToDelete} variant="destructive">
                Delete event
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
      <OpenAnywayDialog {...status.confirm} />
      {canDelete ? (
        <DeleteEventDialog
          event={event}
          onOpenChange={setDeleting}
          open={deleting}
        />
      ) : null}
    </>
  );
};
