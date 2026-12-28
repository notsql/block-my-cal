import { Popover, PopoverContent } from "@bmc/ui/components/popover";
import type { Ref } from "react";
import { useState } from "react";

import { DateTrigger } from "./date-trigger";
import { PickerCalendar } from "./picker-calendar";

export const DatePicker = ({
  from,
  id,
  invalid = false,
  onChange,
  ref,
  value,
}: {
  // Days before this "YYYY-MM-DD" cannot be picked.
  from?: string;
  id: string;
  invalid?: boolean;
  onChange: (isoDate: string) => void;
  ref?: Ref<HTMLButtonElement>;
  // "YYYY-MM-DD", or "" when nothing is picked yet.
  value: string;
}) => {
  const [open, setOpen] = useState(false);

  const handlePick = (isoDate: string) => {
    onChange(isoDate);
    setOpen(false);
  };

  return (
    <Popover onOpenChange={setOpen} open={open}>
      <DateTrigger id={id} invalid={invalid} ref={ref} value={value} />
      <PopoverContent align="start" className="w-auto p-0">
        <PickerCalendar from={from} onPick={handlePick} value={value} />
      </PopoverContent>
    </Popover>
  );
};
