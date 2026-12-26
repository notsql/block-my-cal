import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@bmc/ui/components/dialog";

import { AnswersList } from "./answers-list";
import { guestLabel } from "./guest-label";
import type { MeetingGuest } from "./meeting-types";

export type AnsweringGuest = Pick<MeetingGuest, "email" | "id" | "name">;

export const AnswersDialog = ({
  eventId,
  guest,
  onOpenChange,
  open,
}: {
  eventId: string;
  guest: AnsweringGuest;
  onOpenChange: (open: boolean) => void;
  open: boolean;
}) => (
  <Dialog onOpenChange={onOpenChange} open={open}>
    <DialogContent className="flex max-h-11/12 flex-col">
      <DialogHeader>
        <DialogTitle className="pr-8 leading-snug wrap-break-word">
          {guestLabel(guest)}
        </DialogTitle>
        {guest.name === "" ? null : (
          <DialogDescription className="wrap-break-word">
            {guest.email}
          </DialogDescription>
        )}
      </DialogHeader>
      <div className="-mx-6 min-h-0 overflow-y-auto px-6">
        <AnswersList eventId={eventId} guestId={guest.id} />
      </div>
    </DialogContent>
  </Dialog>
);
