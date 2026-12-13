import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@bmc/ui/components/dialog";
import { AddRoomForm } from "./add-room-form";
import type { Room } from "./room-types";

// The Add a room form in a dialog opened from elsewhere, such as a list's "Add new room…".
export const NewRoomDialog = ({
  eventId,
  onAdded,
  onOpenChange,
  open,
}: {
  eventId: string;
  onAdded: (room: Room) => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}) => (
  <Dialog onOpenChange={onOpenChange} open={open}>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>Add a room</DialogTitle>
        <DialogDescription>
          Guests and hosts see the name in their meeting details.
        </DialogDescription>
      </DialogHeader>
      <AddRoomForm eventId={eventId} onAdded={onAdded} />
    </DialogContent>
  </Dialog>
);
