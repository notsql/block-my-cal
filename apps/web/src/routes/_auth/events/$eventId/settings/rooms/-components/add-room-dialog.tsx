import { Button } from "@bmc/ui/components/button";
import { PlusIcon } from "lucide-react";
import { useState } from "react";

import { NewRoomDialog } from "./new-room-dialog";

// Asked for as a row, it closes a phone's list of rooms instead of heading it.
export const AddRoomDialog = ({
  asRow = false,
  eventId,
}: {
  asRow?: boolean;
  eventId: string;
}) => {
  const [open, setOpen] = useState(false);

  const show = () => {
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
  };

  return (
    <>
      <Button
        className={asRow ? "h-12 w-full justify-start rounded-none px-5" : ""}
        onClick={show}
        variant={asRow ? "ghost" : "default"}
      >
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
