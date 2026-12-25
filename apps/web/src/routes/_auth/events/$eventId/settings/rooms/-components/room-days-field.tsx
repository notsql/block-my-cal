import { FieldTitle } from "@bmc/ui/components/field";
import { ToggleGroup, ToggleGroupItem } from "@bmc/ui/components/toggle-group";
import { useId } from "react";

import { weekdayNames } from "./room-hours";

// Which of the event's weekdays the room's hours apply to.
export const RoomDaysField = ({
  onChange,
  options,
  value,
}: {
  onChange: (weekdays: number[]) => void;
  options: number[];
  value: number[];
}) => {
  const titleId = useId();

  const handleChange = (pressed: unknown[]) => {
    onChange(options.filter((weekday) => pressed.includes(String(weekday))));
  };

  return (
    <div className="flex flex-col gap-3">
      <FieldTitle id={titleId}>Days</FieldTitle>
      <ToggleGroup
        aria-labelledby={titleId}
        className="w-full"
        multiple
        onValueChange={handleChange}
        spacing={1}
        value={value.map(String)}
        variant="outline"
      >
        {options.map((weekday) => {
          const { long, short } = weekdayNames(weekday);

          return (
            <ToggleGroupItem
              aria-label={long}
              className="aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary/90 aria-pressed:hover:text-primary-foreground max-w-16 flex-1 px-0"
              key={weekday}
              value={String(weekday)}
            >
              {short}
            </ToggleGroupItem>
          );
        })}
      </ToggleGroup>
    </div>
  );
};
