import { Button } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";

import { DayDot } from "@/components/timetable/day-dot";
import type { DayStates } from "@/components/timetable/day-state";
import {
  DAY_STATE_LABEL,
  DayState,
  stateOn,
} from "@/components/timetable/day-state";
import { useFormat } from "@/components/use-format";

const DayButton = ({
  day,
  onPick,
  shown,
  state,
}: {
  day: string;
  onPick: (day: string) => void;
  shown: boolean;
  state: DayState;
}) => {
  const { formatDayHeading } = useFormat();
  const heading = formatDayHeading(day);
  const free = state !== DayState.None;

  const pick = () => {
    onPick(day);
  };

  return (
    <Button
      aria-current={shown ? "true" : undefined}
      aria-label={`${heading}, ${DAY_STATE_LABEL[state]}`}
      className={cn(
        "h-auto shrink-0 flex-col gap-1 px-2 py-1.5 text-xs tabular-nums",
        !free && "text-muted-foreground"
      )}
      disabled={!free}
      onClick={pick}
      type="button"
      variant={shown ? "secondary" : "ghost"}
    >
      {heading}
      <DayDot state={state} />
    </Button>
  );
};

// Every day the times span: a ring where something is free, filled where the guest picked.
// A tap shows that day.
export const DayStrip = ({
  days,
  dayStates,
  onPick,
  shownDays,
}: {
  days: string[];
  dayStates: DayStates;
  onPick: (day: string) => void;
  shownDays: string[];
}) => (
  <div className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
    {days.map((day) => (
      <DayButton
        day={day}
        key={day}
        onPick={onPick}
        shown={shownDays.includes(day)}
        state={stateOn(dayStates, day)}
      />
    ))}
  </div>
);
