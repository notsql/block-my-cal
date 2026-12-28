import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@bmc/ui/components/dialog";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@bmc/ui/components/popover";
import { cn } from "@bmc/ui/lib/utils";
import type { MouseEvent } from "react";
import { useState } from "react";

import { MODAL_WIDTH } from "@/components/modal-width";
import { useWideTimetable } from "@/components/timetable/use-wide-timetable";
import { isLocalTimeZone } from "@/lib/is-local-time-zone";

import { MeetingSlot } from "./meeting-slot";
import type { Meeting } from "./meeting-types";
import { MoveMeetingDialog } from "./move-meeting-dialog";
import { useMoveMeeting } from "./use-move-meeting";
import type { WhenEvent } from "./when-picker";
import { WhenPicker } from "./when-picker";

// When the meeting is. Organisers press the time to pick another on the same day, or the
// day to pick another day first. On a phone the picker is a dialog.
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
  const wide = useWideTimetable();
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

  const triggerProps = {
    "aria-label": `When, ${name}`,
    children: <MeetingSlot meeting={meeting} timeZone={event.timeZone} />,
    className:
      "focus-visible:ring-ring/50 hover:bg-muted -mx-2 rounded-md px-2 outline-none focus-visible:ring-3 disabled:opacity-50",
    disabled: move.pending,
    onClick: choosePart,
  };
  const picker = (
    <WhenPicker
      event={event}
      meeting={meeting}
      onPick={pick}
      startWithTimes={startWithTimes}
      suggested={suggested}
    />
  );

  return (
    <>
      {wide ? (
        <Popover onOpenChange={setOpen} open={open}>
          <PopoverTrigger {...triggerProps} />
          <PopoverContent align="start" className="w-auto gap-0 p-0">
            {picker}
          </PopoverContent>
        </Popover>
      ) : (
        <Dialog onOpenChange={setOpen} open={open}>
          <DialogTrigger {...triggerProps} />
          <DialogContent
            className={cn("max-h-11/12 gap-4 overflow-y-auto p-4", MODAL_WIDTH)}
          >
            <DialogHeader className="min-w-0 pr-8">
              <DialogTitle>Move meeting</DialogTitle>
              <DialogDescription className="tabular-nums">
                {name}.
                {isLocalTimeZone(event.timeZone)
                  ? null
                  : ` Times are in ${event.timeZone}.`}
              </DialogDescription>
            </DialogHeader>
            <div className="min-w-0">{picker}</div>
          </DialogContent>
        </Dialog>
      )}
      <MoveMeetingDialog
        onConfirm={move.confirm}
        onOpenChange={move.changeConfirming}
        open={move.confirming}
      />
    </>
  );
};
