import { Field, FieldTitle } from "@bmc/ui/components/field";
import { useId } from "react";

import { ClockSelect } from "@/components/clock-select";
import { useFormat } from "@/components/use-format";
import { formatMinute, fromClockParts, toClockParts } from "@/lib/clock-parts";

const HOURS_PER_DAY = 24;
const HOURS = Array.from({ length: HOURS_PER_DAY }, (_, hour) => hour);
const QUARTERS = [0, 15, 30, 45];

// A time of day in quarter hours, as minutes after midnight.
export const ClockTimeField = ({
  label,
  onChange,
  value,
}: {
  label: string;
  onChange: (minutes: number) => void;
  value: number;
}) => {
  const titleId = useId();
  const { formatHour } = useFormat();
  const { hour, minute } = toClockParts(value);

  const changeHour = (next: number) => {
    onChange(fromClockParts({ hour: next, minute }));
  };
  const changeMinute = (next: number) => {
    onChange(fromClockParts({ hour, minute: next }));
  };

  return (
    <Field aria-labelledby={titleId}>
      <FieldTitle id={titleId}>{label}</FieldTitle>
      <div className="flex items-center gap-2">
        <ClockSelect
          format={formatHour}
          label={`${label} hour`}
          onChange={changeHour}
          options={HOURS}
          value={hour}
        />
        <span aria-hidden="true">:</span>
        <ClockSelect
          format={formatMinute}
          label={`${label} minute`}
          onChange={changeMinute}
          options={QUARTERS}
          value={minute}
        />
      </div>
    </Field>
  );
};
