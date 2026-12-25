import { Button } from "@bmc/ui/components/button";
import { UserMinusIcon } from "lucide-react";
import { useState } from "react";

import { guestCount } from "./guest-count";
import type { Guest } from "./guest-types";
import { RemoveGuestsDialog } from "./remove-guests-dialog";

// Removes the ticked guests from the toolbar, where the count beside it says how many.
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
      <Button
        aria-label={`Remove ${guestCount(guests.length)}`}
        onClick={ask}
        variant="outline"
      >
        <UserMinusIcon aria-hidden="true" />
        Remove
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
