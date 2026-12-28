import { Popover, PopoverContent } from "@bmc/ui/components/popover";
import type { Ref, RefObject } from "react";
import { useRef, useState } from "react";

import { DateTrigger } from "./date-trigger";
import { PickerCalendar } from "./picker-calendar";

export const DatePicker = ({
  focusAfterPick,
  from,
  id,
  invalid = false,
  onChange,
  ref,
  value,
}: {
  // Takes focus once a day is picked. Closing without a pick returns it to the button.
  focusAfterPick?: RefObject<HTMLElement | null>;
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
  const pickedRef = useRef<boolean>(false);

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      pickedRef.current = false;
    }

    setOpen(nextOpen);
  };
  const handlePick = (isoDate: string) => {
    pickedRef.current = true;
    onChange(isoDate);
    setOpen(false);
  };
  // Asked for as the calendar closes; true is the button that opened it.
  const finalFocus = () =>
    pickedRef.current ? (focusAfterPick?.current ?? true) : true;

  return (
    <Popover onOpenChange={handleOpenChange} open={open}>
      <DateTrigger id={id} invalid={invalid} ref={ref} value={value} />
      <PopoverContent
        align="start"
        className="w-auto p-0"
        finalFocus={finalFocus}
      >
        <PickerCalendar from={from} onPick={handlePick} value={value} />
      </PopoverContent>
    </Popover>
  );
};
