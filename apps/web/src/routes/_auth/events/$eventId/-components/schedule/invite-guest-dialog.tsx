import { Button } from "@bmc/ui/components/button";
import {
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@bmc/ui/components/dialog";
import { PlusIcon } from "lucide-react";
import { useEffect, useState } from "react";

import { LoadedPart } from "@/components/loaded-part";
import { ResponsiveDialog } from "@/components/responsive-dialog";
import { ResponsiveDialogContent } from "@/components/responsive-dialog-content";

import { inviteGuestFormCode } from "./load-invite-guest-form";

export const InviteGuestDialog = ({ eventId }: { eventId: string }) => {
  const [open, setOpen] = useState(false);

  // Normally there before anyone opens the dialog.
  useEffect(() => {
    inviteGuestFormCode.load();
  }, []);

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
        <LoadedPart code={inviteGuestFormCode} skeletonClass="h-28 w-full">
          {(InviteGuestForm) => (
            <InviteGuestForm eventId={eventId} onSent={close} />
          )}
        </LoadedPart>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
};
