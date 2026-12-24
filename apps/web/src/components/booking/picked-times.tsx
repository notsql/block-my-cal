import type { Range } from "@/components/timetable/ranges";

import { useFormat } from "@/components/use-format";

import { rangesByDay } from "./slot-days";

// The picks read back as times, so a guest can check them without scanning the grid.
export const PickedTimes = ({
  blocks,
  timeZone,
}: {
  blocks: Range[];
  timeZone: string;
}) => {
  const format = useFormat();

  if (blocks.length === 0) {
    return null;
  }

  return (
    <div className="flex flex-col gap-2 pt-2">
      <h3 className="text-sm font-medium" id="picked-times-heading">
        Your times
      </h3>
      <ul
        aria-labelledby="picked-times-heading"
        className="flex flex-col gap-1 text-sm"
      >
        {rangesByDay(blocks, timeZone, format).map(({ day, label, times }) => (
          <li className="flex gap-3 tabular-nums" key={day}>
            <span className="w-20 shrink-0 font-medium">{label}</span>
            <span className="text-muted-foreground">{times}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};
