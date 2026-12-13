import { Button } from "@bmc/ui/components/button";
import { PlusIcon } from "lucide-react";
import { useState } from "react";

import { NewRoomDialog } from "./new-room-dialog";

export const AddRoomDialog = ({ eventId }: { eventId: string }) => {
  const [open, setOpen] = useState(false);

  const show = () => {
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
  };

  return (
    <>
      <Button onClick={show}>
        <PlusIcon aria-hidden="true" />
        Add room
      </Button>
      <NewRoomDialog
        eventId={eventId}
        onAdded={close}
        onOpenChange={setOpen}
        open={open}
      />
    </>
  );
};
