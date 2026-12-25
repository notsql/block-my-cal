import { cn } from "@bmc/ui/lib/utils";

import { isWeekend, toCalendarDay } from "@/lib/format";

// A day as a painting grid heads it: "Sat 9", with weekends muted and today's date circled.
export const DayFace = ({
  day,
  isToday,
}: {
  day: string;
  isToday: boolean;
}) => {
  const [weekday, date] = toCalendarDay(day).split(" ");

  return (
    <span
      className={cn(
        "text-sm font-normal tabular-nums",
        isWeekend(day) ? "text-muted-foreground" : "text-foreground"
      )}
    >
      {weekday}{" "}
      <span
        className={cn(
          isToday &&
            "bg-foreground text-background inline-flex size-6 items-center justify-center rounded-full font-medium"
        )}
      >
        {date}
      </span>
    </span>
  );
};
