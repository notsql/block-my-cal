import { DropdownMenuItem } from "@bmc/ui/components/dropdown-menu";
import { UserMinusIcon } from "lucide-react";

import type { MeetingGuest } from "./meeting-types";

export const ReleaseGuestItem = ({
  guest,
  onRelease,
}: {
  guest: MeetingGuest;
  onRelease: (guest: MeetingGuest) => void;
}) => {
  const release = () => {
    onRelease(guest);
  };

  return (
    <DropdownMenuItem onClick={release}>
      <UserMinusIcon aria-hidden="true" />
      Release {guest.name}
    </DropdownMenuItem>
  );
};
