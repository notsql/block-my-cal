import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@bmc/ui/components/dialog";
import { cn } from "@bmc/ui/lib/utils";
import type { RefObject } from "react";
import { useEffect } from "react";

import { LoadedPart } from "@/components/loaded-part";
import { MODAL_WIDTH } from "@/components/modal-width";

import { addRoomFormCode } from "./load-add-room-form";
import type { Room, RoomEvent } from "./room-types";

// The Add a room form in a dialog opened from elsewhere, such as a list's "Add new room…".
export const NewRoomDialog = ({
  event,
  finalFocus,
  onAdded,
  onOpenChange,
  open,
}: {
  event: RoomEvent;
  // Gets focus as it closes, if not what had it before.
  finalFocus?: RefObject<HTMLElement | null>;
  onAdded: (room: Room) => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}) => {
  // Normally there before anyone opens the dialog.
  useEffect(() => {
    addRoomFormCode.load();
  }, []);

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      {/* Tall enough to need scrolling on a small phone. */}
      <DialogContent
        className={cn("max-h-dvh overflow-y-auto", MODAL_WIDTH)}
        finalFocus={finalFocus}
      >
        <DialogHeader>
          <DialogTitle>Add a room</DialogTitle>
          <DialogDescription>
            Guests and hosts see the name in their meeting details.
          </DialogDescription>
        </DialogHeader>
        <LoadedPart code={addRoomFormCode} skeletonClass="h-72 w-full">
          {(AddRoomForm) => <AddRoomForm event={event} onAdded={onAdded} />}
        </LoadedPart>
      </DialogContent>
    </Dialog>
  );
};
