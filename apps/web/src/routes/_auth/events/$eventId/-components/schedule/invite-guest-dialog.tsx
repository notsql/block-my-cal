import { Button } from "@bmc/ui/components/button";
import {
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@bmc/ui/components/dialog";
import { PlusIcon } from "lucide-react";
import { useState } from "react";

import { ResponsiveDialog } from "@/components/responsive-dialog";
import { ResponsiveDialogContent } from "@/components/responsive-dialog-content";

import { InviteGuestForm } from "./invite-guest-form";

export const InviteGuestDialog = ({ eventId }: { eventId: string }) => {
  const [open, setOpen] = useState(false);

  const close = () => {
    setOpen(false);
  };

  return (
    <ResponsiveDialog onOpenChange={setOpen} open={open}>
      <DialogTrigger render={<Button />}>
        <PlusIcon aria-hidden="true" />
        Invite guest
      </DialogTrigger>
      <ResponsiveDialogContent>
        <DialogHeader>
          <DialogTitle>Invite a guest</DialogTitle>
          <DialogDescription>
            We email them a private link to pick their teams and times.
          </DialogDescription>
        </DialogHeader>
        <InviteGuestForm eventId={eventId} onSent={close} />
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
};
