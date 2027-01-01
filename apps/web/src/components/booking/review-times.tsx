import type { Range } from "@/components/timetable/ranges";
import { useFormat } from "@/components/use-format";
import { zoneName } from "@/lib/zone-name";

import { rangesByDay } from "./slot-days";

// The times chosen, a row for each day, with those that adjoin joined up.
export const ReviewTimes = ({
  timeZone,
  times: chosen,
}: {
  timeZone: string;
  times: Range[];
}) => {
  const format = useFormat();
  const days = rangesByDay(chosen, timeZone, format);

  return (
    <>
      <p className="text-muted-foreground text-sm">
        Times in {zoneName(timeZone)}
      </p>
      <ul className="flex flex-col gap-1 text-sm">
        {days.map(({ day, label, times }) => (
          <li className="flex gap-3 tabular-nums" key={day}>
            <span className="w-20 shrink-0 font-medium">{label}</span>
            <span>{times}</span>
          </li>
        ))}
      </ul>
    </>
  );
};
