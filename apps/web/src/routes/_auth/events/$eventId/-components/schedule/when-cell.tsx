import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@bmc/ui/components/popover";
import type { MouseEvent } from "react";
import { useState } from "react";

import { MeetingSlot } from "./meeting-slot";
import type { Meeting } from "./meeting-types";
import { MoveMeetingDialog } from "./move-meeting-dialog";
import { useMoveMeeting } from "./use-move-meeting";
import type { WhenEvent } from "./when-picker";
import { WhenPicker } from "./when-picker";

// When the meeting is. Organisers press the time to pick another on the same day, or the
// day to pick another day first.
export const WhenCell = ({
  canManage,
  event,
  meeting,
  name,
  suggested,
}: {
  canManage: boolean;
  event: WhenEvent;
  meeting: Meeting;
  name: string;
  suggested: Date[];
}) => {
  const move = useMoveMeeting(meeting);
  const [open, setOpen] = useState(false);
  const [startWithTimes, setStartWithTimes] = useState(true);

  if (!canManage) {
    return <MeetingSlot meeting={meeting} timeZone={event.timeZone} />;
  }

  // Pressing the day opens the calendar; anything else, the keyboard included, goes
  // straight to the meeting's day and its times.
  const choosePart = (pressed: MouseEvent<HTMLButtonElement>) => {
    const { target } = pressed;
    const part =
      target instanceof Element
        ? target.closest("[data-when-part]")?.getAttribute("data-when-part")
        : null;

    setStartWithTimes(part !== "day");
  };
  const pick = (startsAt: Date) => {
    setOpen(false);
    move.request({ startsAt, roomId: meeting.room?.id ?? null });
  };

  return (
    <>
      <Popover onOpenChange={setOpen} open={open}>
        <PopoverTrigger
          aria-label={`When, ${name}`}
          className="focus-visible:ring-ring/50 hover:bg-muted -mx-2 rounded-md px-2 outline-none focus-visible:ring-3 disabled:opacity-50"
          disabled={move.pending}
          onClick={choosePart}
        >
          <MeetingSlot meeting={meeting} timeZone={event.timeZone} />
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto gap-0 p-0">
          <WhenPicker
            event={event}
            meeting={meeting}
            onPick={pick}
            startWithTimes={startWithTimes}
            suggested={suggested}
          />
        </PopoverContent>
      </Popover>
      <MoveMeetingDialog
        onConfirm={move.confirm}
        onOpenChange={move.changeConfirming}
        open={move.confirming}
      />
    </>
  );
};
