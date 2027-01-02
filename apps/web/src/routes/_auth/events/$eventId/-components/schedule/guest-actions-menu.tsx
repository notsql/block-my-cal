import { Button } from "@bmc/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@bmc/ui/components/dropdown-menu";
import {
  CalendarPlusIcon,
  EllipsisVerticalIcon,
  UserMinusIcon,
} from "lucide-react";
import { useState } from "react";

import { WithTooltip } from "@/components/with-tooltip";

import { guestLabel } from "./guest-label";
import type { Guest } from "./guest-types";
import { isWaiting } from "./is-waiting";
import { RemoveGuestsDialog } from "./remove-guests-dialog";
import { SelectGuestItem } from "./select-guest-item";
import { useAsksQuestions } from "./use-asks-questions";
import { useScheduleGuests } from "./use-schedule-guests";
import { ViewAnswersItems } from "./view-answers-items";

// For a guest with no meeting; one with a meeting has MeetingActionsMenu.
export const GuestActionsMenu = ({
  guest,
  onRemoved,
  onSelect,
  openGuestId,
}: {
  guest: Guest;
  onRemoved?: () => Promise<void>;
  // Starts selecting with this guest; only the phone's list has it.
  onSelect?: () => void;
  // The guest whose page the menu is on, if any.
  openGuestId?: string;
}) => {
  const [removing, setRemoving] = useState(false);
  const { run } = useScheduleGuests(guest.eventId);
  const asksQuestions = useAsksQuestions(guest.eventId);

  const askToRemove = () => {
    setRemoving(true);
  };
  const schedule = () => {
    run([guest.id]);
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
          <SelectGuestItem onSelect={onSelect} />
          {asksQuestions && guest.submittedAt !== null ? (
            <ViewAnswersItems
              eventId={guest.eventId}
              guests={[guest]}
              openGuestId={openGuestId}
            />
          ) : null}
          {isWaiting(guest) ? (
            <DropdownMenuItem onClick={schedule}>
              <CalendarPlusIcon aria-hidden="true" />
              Schedule guest
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem onClick={askToRemove} variant="destructive">
            <UserMinusIcon aria-hidden="true" />
            Remove guest
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <RemoveGuestsDialog
        guests={[guest]}
        onOpenChange={setRemoving}
        onRemoved={onRemoved}
        open={removing}
      />
    </>
  );
};
