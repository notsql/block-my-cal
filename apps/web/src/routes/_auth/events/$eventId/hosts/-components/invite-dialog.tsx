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

import { InviteForm } from "./invite-form";

export const InviteDialog = ({ eventId }: { eventId: string }) => {
  const [open, setOpen] = useState(false);

  const close = () => {
    setOpen(false);
  };

  return (
    <Dialog onOpenChange={setOpen} open={open}>
      <DialogTrigger render={<Button />}>
        <PlusIcon aria-hidden="true" />
        Invite people
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Invite people</DialogTitle>
          <DialogDescription>
            Each person gets an email to join. Hosts join free.
          </DialogDescription>
        </DialogHeader>
        <InviteForm eventId={eventId} onSent={close} />
      </DialogContent>
    </Dialog>
  );
};
