import { Button } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";

import { useFormat } from "@/components/use-format";

import type { DayState } from "./day-state";
import { DAY_STATE_LABEL } from "./day-state";
import { WeekDayFace } from "./week-day-face";
import { WEEK_DAY_CLASS } from "./week-row-classes";

export const WeekRowDay = ({
  day,
  index,
  onShow,
  pillEnd,
  pillStart,
  shown,
  state,
}: {
  day: string;
  index: number;
  onShow: (index: number) => void;
  // The days on screen share one pill, rounded only at its outer ends.
  pillEnd: boolean;
  pillStart: boolean;
  shown: boolean;
  state?: DayState;
}) => {
  const { formatDayHeading } = useFormat();

  const name = `Show ${formatDayHeading(day)}`;

  const show = () => {
    onShow(index);
  };

  return (
    <Button
      aria-current={shown ? "true" : undefined}
      aria-label={state ? `${name}, ${DAY_STATE_LABEL[state]}` : name}
      className={cn(
        WEEK_DAY_CLASS,
        shown && !pillEnd && "rounded-r-none",
        shown && !pillStart && "rounded-l-none"
      )}
      onClick={show}
      type="button"
      variant={shown ? "secondary" : "ghost"}
    >
      <WeekDayFace day={day} state={state} />
    </Button>
  );
};
