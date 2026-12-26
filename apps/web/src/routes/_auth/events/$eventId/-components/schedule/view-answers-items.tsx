import { DropdownMenuItem } from "@bmc/ui/components/dropdown-menu";

import type { AnsweringGuest } from "./answers-dialog";
import { guestLabel } from "./guest-label";

// One item for each guest, who is named only when there are several.
export const ViewAnswersItems = ({
  guests,
  onView,
}: {
  guests: AnsweringGuest[];
  onView: (guest: AnsweringGuest) => void;
}) =>
  guests.map((guest) => (
    <DropdownMenuItem key={guest.id} onClick={() => onView(guest)}>
      {guests.length === 1
        ? "View answers"
        : `View ${guestLabel(guest)}'s answers`}
    </DropdownMenuItem>
  ));
