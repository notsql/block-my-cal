import { Checkbox } from "@bmc/ui/components/checkbox";

import { guestLabel } from "./guest-label";
import type { Guest } from "./guest-types";

// Ticks a guest for the selection bar: sending their meeting, or removing them.
export const GuestSelect = ({
  guest,
  onSelectedChange,
  selected,
}: {
  guest: Guest;
  onSelectedChange: (guestId: string, selected: boolean) => void;
  selected: boolean;
}) => {
  const handleChange = (checked: boolean) => {
    onSelectedChange(guest.id, checked);
  };

  return (
    <Checkbox
      aria-label={`Select ${guestLabel(guest)}`}
      checked={selected}
      className="mt-0.5"
      onCheckedChange={handleChange}
    />
  );
};
