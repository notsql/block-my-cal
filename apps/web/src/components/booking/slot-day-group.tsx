import { ToggleGroup, ToggleGroupItem } from "@bmc/ui/components/toggle-group";
import { useId } from "react";

import type { SlotDay } from "./slot-days";

export const SlotDayGroup = ({
  day,
  onChange,
  picked,
}: {
  day: SlotDay;
  onChange: (dayValues: string[], pickedValues: string[]) => void;
  picked: Set<string>;
}) => {
  const id = useId();
  const values = day.slots.map(({ value }) => value);
  const handleChange = (next: string[]) => {
    onChange(values, next);
  };

  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-muted-foreground text-sm font-medium" id={id}>
        {day.label}
      </h3>
      <ToggleGroup
        aria-labelledby={id}
        className="grid w-full grid-cols-4 sm:grid-cols-6 md:grid-cols-8"
        multiple
        onValueChange={handleChange}
        value={values.filter((value) => picked.has(value))}
        variant="outline"
      >
        {day.slots.map((slot) => (
          <ToggleGroupItem
            className="aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary/85 aria-pressed:hover:text-primary-foreground tabular-nums"
            key={slot.value}
            value={slot.value}
          >
            {slot.time}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
};
