import { DropdownMenuItem } from "@bmc/ui/components/dropdown-menu";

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
    <DropdownMenuItem onClick={release}>Release {guest.name}</DropdownMenuItem>
  );
};
