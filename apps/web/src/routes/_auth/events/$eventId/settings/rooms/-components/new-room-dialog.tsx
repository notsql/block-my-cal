import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@bmc/ui/components/dialog";
import { AddRoomForm } from "./add-room-form";
import type { Room, RoomEvent } from "./room-types";

// The Add a room form in a dialog opened from elsewhere, such as a list's "Add new room…".
export const NewRoomDialog = ({
  event,
  onAdded,
  onOpenChange,
  open,
}: {
  event: RoomEvent;
  onAdded: (room: Room) => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}) => (
  <Dialog onOpenChange={onOpenChange} open={open}>
    {/* Tall enough to need scrolling on a small phone. */}
    <DialogContent className="max-h-dvh overflow-y-auto">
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
