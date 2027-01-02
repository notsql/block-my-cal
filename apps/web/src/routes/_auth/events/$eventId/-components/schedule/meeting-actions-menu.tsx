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
  meeting,
  name,
  onSelect,
  openGuestId,
}: {
  meeting: Meeting;
  name: string;
  // Starts selecting with the row's guest; only the phone's list has it.
  onSelect?: () => void;
  // The guest whose page the menu is on, if any.
  openGuestId?: string;
}) => {
  const reassign = useReassignMeeting(meeting);
  const asksQuestions = useAsksQuestions(meeting.eventId);
  const [reassigning, setReassigning] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [releasing, setReleasing] = useState<MeetingGuest | null>(null);
  const isSent = meeting.status === MeetingStatus.Sent;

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
            {asksQuestions ? (
              <ViewAnswersItems
                eventId={meeting.eventId}
                guests={meeting.guests}
                openGuestId={openGuestId}
              />
            ) : null}
            <DropdownMenuItem
              disabled={reassign.pending}
              onClick={askToReassign}
            >
              <RefreshCwIcon aria-hidden="true" />
              Find a new panel
            </DropdownMenuItem>
            {meeting.guests.map((guest) => (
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
