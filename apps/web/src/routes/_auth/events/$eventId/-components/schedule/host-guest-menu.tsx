import { Button } from "@bmc/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@bmc/ui/components/dropdown-menu";
import { EllipsisVerticalIcon } from "lucide-react";

import { WithTooltip } from "@/components/with-tooltip";

import { guestLabel } from "./guest-label";
import type { Guest } from "./guest-types";
import { useAsksQuestions } from "./use-asks-questions";
import { ViewAnswersItems } from "./view-answers-items";

// For hosts who can't manage the schedule: a guest's answers, and nothing else.
export const HostGuestMenu = ({ guest }: { guest: Guest }) => {
  const asksQuestions = useAsksQuestions(guest.eventId);

  if (guest.submittedAt === null || !asksQuestions) {
    return null;
  }

  return (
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
        <ViewAnswersItems eventId={guest.eventId} guests={[guest]} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
