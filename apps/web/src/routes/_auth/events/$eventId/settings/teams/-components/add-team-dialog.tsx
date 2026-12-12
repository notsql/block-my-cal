import { Button } from "@bmc/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@bmc/ui/components/dialog";
import { PlusIcon } from "lucide-react";
import { useState } from "react";

import { AddTeamForm } from "./add-team-form";

export const AddTeamDialog = ({ eventId }: { eventId: string }) => {
  const [open, setOpen] = useState(false);

  const close = () => {
    setOpen(false);
  };

  return (
    <Dialog onOpenChange={setOpen} open={open}>
      <DialogTrigger render={<Button />}>
        <PlusIcon aria-hidden="true" />
        Add team
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a team</DialogTitle>
          <DialogDescription>
            Guests see the name when they choose who to meet.
          </DialogDescription>
        </DialogHeader>
        <AddTeamForm eventId={eventId} onAdded={close} />
      </DialogContent>
    </Dialog>
  );
};
