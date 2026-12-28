import { useFormat } from "@/components/use-format";
import { zoneName } from "@/lib/zone-name";

import { rangesByDay, slotRanges } from "./slot-days";

// The times chosen, a row for each day, with those that adjoin joined up.
export const ReviewTimes = ({
  slotMinutes,
  slotStarts,
  timeZone,
}: {
  slotMinutes: number;
  slotStarts: Date[];
  timeZone: string;
}) => {
  const format = useFormat();
  const days = rangesByDay(
    slotRanges(slotStarts, slotMinutes),
    timeZone,
    format
  );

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
