import { MeetingStatus } from "@bmc/models/meeting";
import { Button } from "@bmc/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@bmc/ui/components/dropdown-menu";
import {
  CalendarXIcon,
  EllipsisVerticalIcon,
  RefreshCwIcon,
} from "lucide-react";
import { useState } from "react";

import { WithTooltip } from "@/components/with-tooltip";

import { CancelMeetingDialog } from "./cancel-meeting-dialog";
import type { Meeting, MeetingGuest } from "./meeting-types";
import { ReassignMeetingDialog } from "./reassign-meeting-dialog";
import { ReleaseGuestDialog } from "./release-guest-dialog";
import { ReleaseGuestItem } from "./release-guest-item";
import { SelectGuestItem } from "./select-guest-item";
import { useAsksQuestions } from "./use-asks-questions";
import { useReassignMeeting } from "./use-reassign-meeting";
import { ViewAnswersItems } from "./view-answers-items";

export const MeetingActionsMenu = ({
  guestId,
  meeting,
  name,
  onGuestPage = false,
  onSelect,
}: {
  // The only guest to offer answers and release for; every guest without it.
  guestId?: string;
  meeting: Meeting;
  name: string;
  // Whether the guest's answers are already on the page, so need no item.
  onGuestPage?: boolean;
  // Starts selecting with the row's guest; only the phone's list has it.
  onSelect?: () => void;
}) => {
  const reassign = useReassignMeeting(meeting);
  const asksQuestions = useAsksQuestions(meeting.eventId);
  const [reassigning, setReassigning] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [releasing, setReleasing] = useState<MeetingGuest | null>(null);
  const isSent = meeting.status === MeetingStatus.Sent;
  const guests =
    guestId === undefined
      ? meeting.guests
      : meeting.guests.filter(({ id }) => id === guestId);

  const askToReassign = () => {
    if (isSent) {
      setReassigning(true);
      return;
    }

    reassign.run();
  };
  const confirmReassign = () => {
    reassign.run();
    setReassigning(false);
  };
  const askToCancel = () => {
    setCancelling(true);
  };
  const stopReleasing = () => {
    setReleasing(null);
  };

  return (
    <>
      <DropdownMenu>
        <WithTooltip label="Meeting actions">
          <DropdownMenuTrigger
            render={
              <Button
                aria-label={`Meeting actions, ${name}`}
                size="icon"
                variant="ghost"
              />
            }
          >
            <EllipsisVerticalIcon aria-hidden="true" />
          </DropdownMenuTrigger>
        </WithTooltip>
        <DropdownMenuContent align="end" className="min-w-52">
          <DropdownMenuGroup>
            <SelectGuestItem onSelect={onSelect} />
            {/* A guest is on a meeting only once they have submitted. */}
            {asksQuestions && !onGuestPage ? (
              <ViewAnswersItems eventId={meeting.eventId} guests={guests} />
            ) : null}
            <DropdownMenuItem
              disabled={reassign.pending}
              onClick={askToReassign}
            >
              <RefreshCwIcon aria-hidden="true" />
              Find a new panel
            </DropdownMenuItem>
            {guests.map((guest) => (
              <ReleaseGuestItem
                guest={guest}
                key={guest.id}
                onRelease={setReleasing}
              />
            ))}
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={askToCancel} variant="destructive">
            <CalendarXIcon aria-hidden="true" />
            Cancel meeting
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ReassignMeetingDialog
        onConfirm={confirmReassign}
        onOpenChange={setReassigning}
        open={reassigning}
        pending={reassign.pending}
      />
      <CancelMeetingDialog
        meeting={meeting}
        onOpenChange={setCancelling}
        open={cancelling}
      />
      <ReleaseGuestDialog
        guest={releasing}
        meeting={meeting}
        onClose={stopReleasing}
      />
    </>
  );
};
