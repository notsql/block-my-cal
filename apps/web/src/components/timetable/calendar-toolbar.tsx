import { cn } from "@bmc/ui/lib/utils";

import { monthRange } from "./month-range";
import { WeekNav } from "./week-nav";

// The top of a calendar: the month its days are in, and the arrows to other days.
export const CalendarToolbar = ({
  className,
  days,
  hasNext,
  hasPrevious,
  onNext,
  onPrevious,
}: {
  className?: string;
  days: string[];
  hasNext: boolean;
  hasPrevious: boolean;
  onNext: () => void;
  onPrevious: () => void;
}) => {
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
        <p className="text-base font-semibold tracking-tight sm:text-xl">
          {monthRange(firstDay, lastDay)}
        </p>
      ) : null}
      <div className="ml-auto">
        <WeekNav
          days={days}
          hasNext={hasNext}
          hasPrevious={hasPrevious}
          onNext={onNext}
          onPrevious={onPrevious}
          showsDates={false}
        />
      </div>
    </div>
  );
};
