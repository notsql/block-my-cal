import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@bmc/ui/components/dialog";

import type { Team } from "../../../-components/people-types";
import { AddTeamForm } from "./add-team-form";

// The Add a team form in a dialog opened from elsewhere, such as a list's "Add new team…".
export const NewTeamDialog = ({
  eventId,
  onAdded,
  onOpenChange,
  open,
}: {
  eventId: string;
  onAdded: (team: Team) => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}) => (
  <Dialog onOpenChange={onOpenChange} open={open}>
    <DialogContent>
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
