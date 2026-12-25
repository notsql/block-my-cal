import { Button } from "@bmc/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@bmc/ui/components/dropdown-menu";
import { EllipsisVerticalIcon } from "lucide-react";
import { useState } from "react";

import { WithTooltip } from "@/components/with-tooltip";

import { guestLabel } from "./guest-label";
import type { Guest } from "./guest-types";
import { RemoveGuestsDialog } from "./remove-guests-dialog";

// For a guest with no meeting; one with a meeting has MeetingActionsMenu.
export const GuestActionsMenu = ({ guest }: { guest: Guest }) => {
  const [removing, setRemoving] = useState(false);

  const askToRemove = () => {
    setRemoving(true);
  };

  return (
    <>
      <DropdownMenu>
        <WithTooltip label="Guest actions">
          <DropdownMenuTrigger
            render={
              <Button
                aria-label={`Guest actions, ${guestLabel(guest)}`}
                size="icon"
                variant="ghost"
              />
            }
          >
            <EllipsisVerticalIcon aria-hidden="true" />
          </DropdownMenuTrigger>
        </WithTooltip>
        <DropdownMenuContent align="end" className="min-w-52">
          <DropdownMenuItem onClick={askToRemove} variant="destructive">
            Remove guest
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <RemoveGuestsDialog
        guests={[guest]}
        onOpenChange={setRemoving}
        open={removing}
      />
    </>
  );
};
