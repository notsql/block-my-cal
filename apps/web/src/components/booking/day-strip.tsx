import { Button } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";

import { useFormat } from "@/components/use-format";

const stateLabel = (free: boolean, picked: boolean): string => {
  if (picked) {
    return "has times you picked";
  }

  return free ? "has free times" : "no free times";
};

const DayButton = ({
  day,
  free,
  onPick,
  picked,
  shown,
}: {
  day: string;
  free: boolean;
  onPick: (day: string) => void;
  picked: boolean;
  shown: boolean;
}) => {
  const { formatDayHeading } = useFormat();
  const heading = formatDayHeading(day);

  const pick = () => {
    onPick(day);
  };

  return (
    <Button
      aria-current={shown ? "true" : undefined}
      aria-label={`${heading}, ${stateLabel(free, picked)}`}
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
      <span
        aria-hidden="true"
        className={cn(
          "size-2 rounded-full",
          free && "border-primary/60 border",
          picked && "bg-primary border-primary"
        )}
      />
    </Button>
  );
};

// Every day the times span: a ring where something is free, filled where the guest picked.
// A tap shows that day.
export const DayStrip = ({
  days,
  freeDays,
  onPick,
  pickedDays,
  shownDays,
}: {
  days: string[];
  freeDays: Set<string>;
  onPick: (day: string) => void;
  pickedDays: Set<string>;
  shownDays: string[];
}) => (
  <div className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
    {days.map((day) => (
      <DayButton
        day={day}
        free={freeDays.has(day)}
        key={day}
        onPick={onPick}
        picked={pickedDays.has(day)}
        shown={shownDays.includes(day)}
      />
    ))}
  </div>
);
