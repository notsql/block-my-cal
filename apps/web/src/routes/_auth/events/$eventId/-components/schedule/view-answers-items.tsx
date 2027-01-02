import { DropdownMenuItem } from "@bmc/ui/components/dropdown-menu";
import { Link } from "@tanstack/react-router";
import { FileTextIcon } from "lucide-react";

import { guestLabel } from "./guest-label";
import type { MeetingGuest } from "./meeting-types";
import { keepView } from "./schedule-view";

// One item for each guest, who is named only when several share the menu.
export const ViewAnswersItems = ({
  eventId,
  guests,
  openGuestId,
}: {
  eventId: string;
  guests: Pick<MeetingGuest, "email" | "id" | "name">[];
  // The guest whose answers are already on the page, who gets no item.
  openGuestId?: string;
}) =>
  guests
    .filter(({ id }) => id !== openGuestId)
    .map((guest) => (
      <DropdownMenuItem
        key={guest.id}
        render={
          <Link
            params={{ eventId, guestId: guest.id }}
            search={keepView}
            to="/events/$eventId/responses/$guestId"
          />
        }
      >
        <FileTextIcon aria-hidden="true" />
        {guests.length === 1
          ? "View answers"
          : `View ${guestLabel(guest)}'s answers`}
      </DropdownMenuItem>
    ));
