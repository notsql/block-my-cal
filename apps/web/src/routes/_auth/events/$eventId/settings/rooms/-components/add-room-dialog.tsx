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

import { AddRoomForm } from "./add-room-form";

export const AddRoomDialog = ({ eventId }: { eventId: string }) => {
  const [open, setOpen] = useState(false);

  const close = () => {
    setOpen(false);
  };

  return (
    <Dialog onOpenChange={setOpen} open={open}>
      <DialogTrigger render={<Button />}>
        <PlusIcon aria-hidden="true" />
        Add room
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a room</DialogTitle>
          <DialogDescription>
            Guests and hosts see the name in their meeting details.
          </DialogDescription>
        </DialogHeader>
        <AddRoomForm eventId={eventId} onAdded={close} />
      </DialogContent>
    </Dialog>
  );
};
