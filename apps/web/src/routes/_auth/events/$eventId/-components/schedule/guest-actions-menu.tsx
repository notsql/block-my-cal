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
  onGuestPage = false,
  onRemoved,
  onSelect,
}: {
  guest: Guest;
  // Whether the guest's answers are already on the page, so need no item.
  onGuestPage?: boolean;
  onRemoved?: () => Promise<void>;
  // Starts selecting with this guest; only the phone's list has it.
  onSelect?: () => void;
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
          {asksQuestions && !onGuestPage && guest.submittedAt !== null ? (
            <ViewAnswersItems eventId={guest.eventId} guests={[guest]} />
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
