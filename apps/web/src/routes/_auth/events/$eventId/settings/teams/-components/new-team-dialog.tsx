import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@bmc/ui/components/dialog";

import type { RefObject } from "react";

import { MODAL_WIDTH } from "@/components/modal-width";

import type { Team } from "../../../-components/people-types";
import { AddTeamForm } from "./add-team-form";

// The Add a team form in a dialog opened from elsewhere, such as a list's "Add new team…".
export const NewTeamDialog = ({
  eventId,
  finalFocus,
  onAdded,
  onOpenChange,
  open,
}: {
  eventId: string;
  // Gets focus as it closes, if not what had it before.
  finalFocus?: RefObject<HTMLElement | null>;
  onAdded: (team: Team) => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}) => (
  <Dialog onOpenChange={onOpenChange} open={open}>
    <DialogContent className={MODAL_WIDTH} finalFocus={finalFocus}>
      <DialogHeader>
        <DialogTitle>Add a team</DialogTitle>
        <DialogDescription>
          Guests see the name when they choose who to meet.
        </DialogDescription>
      </DialogHeader>
      <AddTeamForm eventId={eventId} onAdded={onAdded} />
    </DialogContent>
  </Dialog>
);
