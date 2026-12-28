import { Button } from "@bmc/ui/components/button";
import { PlusIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useRef, useState } from "react";

import { NewRoomDialog } from "./new-room-dialog";
import type { RoomEvent } from "./room-types";

// Holds the dialog that adds a room, around a page that puts its button where it likes. The
// button moves once there is a first room, listed before it is saved, so the dialog must not
// move with it. Asked for as a row, the button closes a phone's list instead of heading it.
export const AddRoomDialog = ({
  asRow = false,
  children,
  event,
}: {
  asRow?: boolean;
  children: (addButton: ReactNode) => ReactNode;
  event: RoomEvent;
}) => {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const show = () => {
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
  };

  return (
    <>
      {children(
        <Button
          className={
            asRow ? "h-12 w-full justify-start rounded-none px-5 sm:px-8" : ""
          }
          onClick={show}
          ref={buttonRef}
          variant={asRow ? "ghost" : "default"}
        >
          <PlusIcon aria-hidden="true" />
          Add room
        </Button>
      )}
      <NewRoomDialog
        event={event}
        finalFocus={buttonRef}
        onAdded={close}
        onOpenChange={setOpen}
        open={open}
      />
    </>
  );
};
