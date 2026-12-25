import { buttonVariants } from "@bmc/ui/components/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@bmc/ui/components/popover";
import { cn } from "@bmc/ui/lib/utils";
import { CalendarIcon } from "lucide-react";
import { useState } from "react";

import { DateCalendar } from "@/components/date-calendar";
import { useFormat } from "@/components/use-format";
import { calendarRange } from "@/lib/calendar-range";
import { fromIsoDate, toIsoDate } from "@/lib/iso-date";

interface DatePickerProps {
  // Days before this "YYYY-MM-DD" cannot be picked.
  from?: string;
  id: string;
  invalid?: boolean;
  onChange: (isoDate: string) => void;
  // "YYYY-MM-DD", or "" when nothing is picked yet.
  value: string;
}

export const DatePicker = ({
  from,
  id,
  invalid = false,
  onChange,
  value,
}: DatePickerProps) => {
  const { formatDate, weekStartsOn } = useFormat();
  const [open, setOpen] = useState(false);
  const selected = value === "" ? undefined : fromIsoDate(value);
  const { endMonth, startMonth } = calendarRange({
    from,
    now: new Date(),
    value,
  });
  const handleSelect = (day: Date | undefined) => {
    if (day === undefined) {
      return;
    }

    onChange(toIsoDate(day));
    setOpen(false);
  };

  return (
    <Popover onOpenChange={setOpen} open={open}>
      <PopoverTrigger
        aria-invalid={invalid}
        className={cn(
          buttonVariants({ variant: "outline" }),
          "w-full justify-start gap-2 font-normal tabular-nums",
          value === "" && "text-muted-foreground"
        )}
        id={id}
      >
        <CalendarIcon aria-hidden="true" className="text-muted-foreground" />
        {value === "" ? "Pick a date" : formatDate(value)}
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-0">
        <DateCalendar
          defaultMonth={
            selected ?? (from === undefined ? undefined : fromIsoDate(from))
          }
          disabled={
            from === undefined ? undefined : { before: fromIsoDate(from) }
          }
          endMonth={endMonth}
          mode="single"
          onSelect={handleSelect}
          selected={selected}
          startMonth={startMonth}
          weekStartsOn={weekStartsOn}
        />
      </PopoverContent>
    </Popover>
  );
};
