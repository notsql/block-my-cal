import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@bmc/ui/components/dialog";
import { cn } from "@bmc/ui/lib/utils";
import type { RefObject } from "react";

import { MODAL_WIDTH } from "@/components/modal-width";

import { AddRoomForm } from "./add-room-form";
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
}) => (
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
      <AddRoomForm event={event} onAdded={onAdded} />
    </DialogContent>
  </Dialog>
);
