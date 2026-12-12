import { buttonVariants } from "@bmc/ui/components/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@bmc/ui/components/popover";
import { cn } from "@bmc/ui/lib/utils";
import { ChevronDownIcon } from "lucide-react";
import { useState } from "react";

import { INLINE_TRIGGER } from "./inline-trigger";
import type { Meeting } from "./meeting-types";
import { MoveMeetingDialog } from "./move-meeting-dialog";
import { useMoveMeeting } from "./use-move-meeting";
import type { WhenEvent } from "./when-picker";
import { WhenPicker } from "./when-picker";

// When the meeting is. Organisers open a picker straight from the table.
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

  if (!canManage) {
    return <span className="tabular-nums">{name}</span>;
  }

  const pick = (startsAt: Date) => {
    setOpen(false);
    move.request({ startsAt, roomId: meeting.room?.id ?? null });
  };

  return (
    <>
      <Popover onOpenChange={setOpen} open={open}>
        <PopoverTrigger
          aria-label={`When, ${name}`}
          className={cn(
            buttonVariants({ variant: "ghost", size: "sm" }),
            INLINE_TRIGGER,
            "tabular-nums"
          )}
          disabled={move.pending}
        >
          {name}
          <ChevronDownIcon
            aria-hidden="true"
            className="text-muted-foreground"
          />
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto gap-0 p-0">
          <WhenPicker
            event={event}
            meeting={meeting}
            onPick={pick}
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
