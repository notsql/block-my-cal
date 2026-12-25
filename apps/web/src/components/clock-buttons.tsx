import { ToggleGroup, ToggleGroupItem } from "@bmc/ui/components/toggle-group";
import { useId } from "react";

import type { ClockOptionsProps } from "./clock-option";
import { NONE_PICKED, pickedName } from "./clock-option";

// The hours or minutes as large buttons, all in view, for a phone.
export const ClockButtons = ({
  format,
  label,
  onChange,
  options,
  picked = NONE_PICKED,
  value,
}: ClockOptionsProps) => {
  const labelId = useId();
  // Pressing the chosen button again reports none, and leaves it chosen.
  const choose = ([next]: string[]) => {
    if (next !== undefined) {
      onChange(Number(next));
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <span className="text-muted-foreground text-sm" id={labelId}>
        {label}
      </span>
      <ToggleGroup
        aria-labelledby={labelId}
        className="grid w-full grid-cols-4"
        onValueChange={choose}
        value={value === null ? [] : [String(value)]}
        variant="outline"
      >
        {options.map((option) => (
          <ToggleGroupItem
            aria-label={pickedName(format(option), picked.has(option))}
            className="aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary/90 aria-pressed:hover:text-primary-foreground h-11 px-1 text-base tabular-nums"
            key={option}
            value={String(option)}
          >
            {format(option)}
            {picked.has(option) ? (
              <span
                aria-hidden="true"
                className="bg-primary group-aria-pressed/toggle:bg-primary-foreground size-1.5 shrink-0 rounded-full"
              />
            ) : null}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  );
};
