import { DropdownMenuItem } from "@bmc/ui/components/dropdown-menu";

// Starts selecting on a phone from a guest's own menu; left out where there is no select
// mode.
export const SelectGuestItem = ({
  onSelect,
}: {
  onSelect: (() => void) | undefined;
}) => {
  if (onSelect === undefined) {
    return null;
  }

  return <DropdownMenuItem onClick={onSelect}>Select guest</DropdownMenuItem>;
};
