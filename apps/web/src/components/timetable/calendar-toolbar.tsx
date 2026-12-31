import { cn } from "@bmc/ui/lib/utils";

import { useFormat } from "@/components/use-format";

import { monthRange } from "./month-range";
import { WeekNav } from "./week-nav";

// The top of a calendar: the month its days are in, or its one day, and the arrows to others.
export const CalendarToolbar = ({
  className,
  days,
  hasNext,
  hasPrevious,
  isDaily = false,
  onNext,
  onPrevious,
}: {
  className?: string;
  days: string[];
  hasNext: boolean;
  hasPrevious: boolean;
  // Shows one day at a time, so it is named in full.
  isDaily?: boolean;
  onNext: () => void;
  onPrevious: () => void;
}) => {
  const { formatDayHeading } = useFormat();
  const [firstDay] = days;
  const lastDay = days.at(-1);

  return (
    <div
      className={cn(
        "bg-muted/50 flex items-center gap-3 border-b px-5 py-3 sm:px-6",
        className
      )}
    >
      {firstDay && lastDay ? (
        <p
          className={cn(
            "text-base font-semibold tracking-tight sm:text-lg",
            isDaily && "tabular-nums"
          )}
        >
          {isDaily ? formatDayHeading(firstDay) : monthRange(firstDay, lastDay)}
        </p>
      ) : null}
      <div className="ml-auto">
        <WeekNav
          hasNext={hasNext}
          hasPrevious={hasPrevious}
          isDaily={isDaily}
          onNext={onNext}
          onPrevious={onPrevious}
        />
      </div>
    </div>
  );
};
