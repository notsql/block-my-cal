import { useFormat } from "@/components/use-format";

import { TimeLabel } from "./time-label";

// The space after a calendar's last hour: the time it ends, on its closing line, with the
// day lines running on to the bottom.
export const CalendarFoot = ({
  days,
  time,
}: {
  days: string[];
  // When the last row ends, if that is a time the rows would label.
  time?: number;
}) => {
  const { formatRowTime } = useFormat();

  return (
    <tfoot aria-hidden="true">
      <tr>
        <td className="text-muted-foreground max-sm:bg-background h-grid-foot p-0 text-right align-top text-xs tabular-nums max-sm:sticky max-sm:left-0 max-sm:z-20">
          {time === undefined ? null : (
            <TimeLabel shown time={formatRowTime(time)} />
          )}
        </td>
        {days.map((day) => (
          <td
            className="border-t-border border-l-grid-line max-sm:last:border-r-grid-line border-t border-l p-0 max-sm:border-b max-sm:last:border-r"
            key={day}
          />
        ))}
      </tr>
    </tfoot>
  );
};
