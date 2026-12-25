import { Button } from "@bmc/ui/components/button";
import { UserMinusIcon } from "lucide-react";
import { useState } from "react";

import { guestCount } from "./guest-count";
import type { Guest } from "./guest-types";
import { RemoveGuestsDialog } from "./remove-guests-dialog";

// Removes the ticked guests from the selection bar.
export const RemoveGuestsButton = ({
  guests,
  onRemoved,
}: {
  guests: Guest[];
  onRemoved: () => void;
}) => {
  const [open, setOpen] = useState(false);

  const ask = () => {
    setOpen(true);
  };

  return (
    <>
      <Button disabled={guests.length === 0} onClick={ask} variant="outline">
        <UserMinusIcon aria-hidden="true" />
        {guests.length === 0
          ? "Remove guests"
          : `Remove ${guestCount(guests.length)}`}
      </Button>
      <RemoveGuestsDialog
        guests={guests}
        onOpenChange={setOpen}
        onRemoved={onRemoved}
        open={open}
      />
    </>
  );
};
