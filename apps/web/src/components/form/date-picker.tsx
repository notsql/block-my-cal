import { buttonVariants } from "@bmc/ui/components/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@bmc/ui/components/popover";
import { cn } from "@bmc/ui/lib/utils";
import { CalendarIcon } from "lucide-react";
import type { Ref } from "react";
import { useState } from "react";

import { DateCalendar } from "@/components/date-calendar";
import { useFormat } from "@/components/use-format";
import { calendarRange } from "@/lib/calendar-range";
import { fromIsoDate, toIsoDate } from "@/lib/iso-date";

interface DatePickerProps {
  disabled?: boolean;
  // Days before this "YYYY-MM-DD" cannot be picked.
  from?: string;
  id: string;
  invalid?: boolean;
  onChange: (isoDate: string) => void;
  onOpenChange?: (open: boolean) => void;
  // Left out, the calendar opens and closes by itself.
  open?: boolean;
  // Opens on the month of this "YYYY-MM-DD", rather than of the day picked.
  opensOn?: string;
  ref?: Ref<HTMLButtonElement>;
  // Whether closing gives focus back to the button; false when another field takes it.
  returnsFocus?: boolean;
  // "YYYY-MM-DD", or "" when nothing is picked yet.
  value: string;
}

const dateOf = (isoDate = ""): Date | undefined =>
  isoDate === "" ? undefined : fromIsoDate(isoDate);

export const DatePicker = ({
  disabled = false,
  from,
  id,
  invalid = false,
  onChange,
  onOpenChange,
  open,
  opensOn,
  ref,
  returnsFocus = true,
  value,
}: DatePickerProps) => {
  const { formatDate, weekStartsOn } = useFormat();
  const [ownOpen, setOwnOpen] = useState(false);
  const selected = dateOf(value);
  const earliest = dateOf(from);
  const { endMonth, startMonth } = calendarRange({
    from,
    now: new Date(),
    value,
  });
  const changeOpen = (next: boolean) => {
    setOwnOpen(next);
    onOpenChange?.(next);
  };
  const handleSelect = (day: Date) => {
    onChange(toIsoDate(day));
    changeOpen(false);
  };

  return (
    <Popover onOpenChange={changeOpen} open={open ?? ownOpen}>
      <PopoverTrigger
        aria-invalid={invalid}
        className={cn(
          buttonVariants({ variant: "outline" }),
          "w-full justify-start gap-2 font-normal tabular-nums",
          value === "" && "text-muted-foreground"
        )}
        disabled={disabled}
        id={id}
        ref={ref}
      >
        <CalendarIcon aria-hidden="true" className="text-muted-foreground" />
        {value === "" ? "Pick a date" : formatDate(value)}
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-auto p-0"
        finalFocus={returnsFocus ? undefined : false}
      >
        <DateCalendar
          defaultMonth={dateOf(opensOn) ?? selected ?? earliest}
          disabled={earliest === undefined ? undefined : { before: earliest }}
          endMonth={endMonth}
          mode="single"
          onSelect={handleSelect}
          required
          selected={selected}
          startMonth={startMonth}
          weekStartsOn={weekStartsOn}
        />
      </PopoverContent>
    </Popover>
  );
};
