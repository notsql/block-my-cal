import { ClockButtons } from "@/components/clock-buttons";
import type { ClockOptionsProps } from "@/components/clock-option";
import { ClockSelect } from "@/components/clock-select";

// The hour, then the minute: typed or picked from lists, or on a phone pressed as large
// buttons, where the minutes wait for an hour.
export const TimeFields = ({
  emptyText,
  hour,
  minute,
  wide,
}: {
  // For typed text that names no option.
  emptyText?: string;
  hour: ClockOptionsProps;
  // Null when there is only the hour to choose.
  minute: ClockOptionsProps | null;
  wide: boolean;
}) => {
  if (!wide) {
    return (
      <>
        <ClockButtons {...hour} />
        {minute === null || minute.options.length === 0 ? null : (
          <ClockButtons {...minute} />
        )}
      </>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <ClockSelect {...hour} emptyText={emptyText} placeholder="HH" />
      {minute === null ? null : (
        <>
          <span aria-hidden="true">:</span>
          <ClockSelect
            {...minute}
            disabled={minute.options.length === 0}
            emptyText={emptyText}
            placeholder="MM"
          />
        </>
      )}
    </div>
  );
};
