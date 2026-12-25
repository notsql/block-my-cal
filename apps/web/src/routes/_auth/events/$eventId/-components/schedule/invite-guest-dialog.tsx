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
import type { ComponentProps } from "react";
import { useState } from "react";

import { InviteGuestForm } from "./invite-guest-form";

export const InviteGuestDialog = ({
  eventId,
  variant = "outline",
}: {
  eventId: string;
  variant?: ComponentProps<typeof Button>["variant"];
}) => {
  const [open, setOpen] = useState(false);

  const close = () => {
    setOpen(false);
  };

  return (
    <Dialog onOpenChange={setOpen} open={open}>
      <DialogTrigger render={<Button variant={variant} />}>
        <PlusIcon aria-hidden="true" />
        Invite guest
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Invite a guest</DialogTitle>
          <DialogDescription>
            We email them a private link to pick their teams and times.
          </DialogDescription>
        </DialogHeader>
        <InviteGuestForm eventId={eventId} onSent={close} />
      </DialogContent>
    </Dialog>
  );
};
