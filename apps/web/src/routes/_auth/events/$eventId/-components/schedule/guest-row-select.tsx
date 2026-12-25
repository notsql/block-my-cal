import { Checkbox } from "@bmc/ui/components/checkbox";

import { guestLabel } from "./guest-label";
import type { Guest } from "./guest-types";

// A checkbox laid invisibly over a guest's whole row on a phone, so pressing anywhere on
// the row toggles them; the row's tint is what shows it.
export const GuestRowSelect = ({
  guest,
  onSelectedChange,
  selected,
}: {
  guest: Guest;
  onSelectedChange: (guestId: string, selected: boolean) => void;
  selected: boolean;
}) => {
  const change = (checked: boolean) => {
    onSelectedChange(guest.id, checked);
  };

  return (
    <Checkbox
      aria-label={`Select ${guestLabel(guest)}`}
      checked={selected}
      className="focus-visible:ring-ring absolute inset-0 size-full cursor-pointer rounded-none border-0 shadow-none ring-inset *:hidden after:hidden data-checked:bg-transparent dark:bg-transparent dark:data-checked:bg-transparent"
      onCheckedChange={change}
    />
  );
};
