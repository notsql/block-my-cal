import { buttonVariants } from "@bmc/ui/components/button";
import { Checkbox } from "@bmc/ui/components/checkbox";
import { Field, FieldError, FieldLabel } from "@bmc/ui/components/field";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@bmc/ui/components/popover";
import { cn } from "@bmc/ui/lib/utils";
import { useStore } from "@tanstack/react-form";
import { CalendarIcon } from "lucide-react";
import { useState } from "react";

import { DateCalendar } from "@/components/date-calendar";
import { fieldMessages } from "@/components/form/field-messages";
import { useFieldContext } from "@/components/form/form-context";
import { useFormat } from "@/components/use-format";
import { calendarRange } from "@/lib/calendar-range";
import type { Format } from "@/lib/format";
import { fromIsoDate, toIsoDate } from "@/lib/iso-date";

const NO_END_ID = "endsOn-none";

interface DatesState {
  fieldMeta: { endsOn?: { errors: unknown[] } };
  values: { endsOn: string | null };
}

const datesLabel = (
  startsOn: string,
  endsOn: string | null,
  format: Format
): string => {
  if (startsOn === "") {
    return "Pick dates";
  }

  if (endsOn === "") {
    return `${format.formatDate(startsOn)} – pick an end`;
  }

  return format.formatDateRange(startsOn, endsOn);
};

// Start and end as one range; the end can be left open for an ongoing event.
export const EventDatesField = () => {
  const field = useFieldContext<string>();
  const { form } = field;
  const format = useFormat();
  const endsOn = useStore(
    form.store,
    (state: DatesState) => state.values.endsOn
  );
  const endErrors = useStore(
    form.store,
    (state: DatesState) => state.fieldMeta.endsOn?.errors ?? []
  );
  const [open, setOpen] = useState(false);
  const startsOn = field.state.value;
  const ongoing = endsOn === null;
  const messages = fieldMessages([...field.state.meta.errors, ...endErrors]);
  const invalid = messages.length > 0;
  const from = startsOn === "" ? undefined : fromIsoDate(startsOn);
  const to = endsOn === null || endsOn === "" ? undefined : fromIsoDate(endsOn);
  const now = new Date();
  const { startMonth } = calendarRange({ now, value: startsOn });
  const { endMonth } = calendarRange({ now, value: endsOn || startsOn });

  const handleRange = (range: { from?: Date; to?: Date } | undefined) => {
    if (range?.from === undefined) {
      return;
    }

    field.handleChange(toIsoDate(range.from));
    form.setFieldValue(
      "endsOn",
      range.to === undefined ? "" : toIsoDate(range.to)
    );

    if (range.to !== undefined) {
      setOpen(false);
    }
  };
  const handleStart = (day: Date | undefined) => {
    if (day === undefined) {
      return;
    }

    field.handleChange(toIsoDate(day));
    setOpen(false);
  };
  const handleOngoing = (checked: boolean) => {
    form.setFieldValue("endsOn", checked ? null : "");
  };

  return (
    <Field data-invalid={invalid}>
      <FieldLabel htmlFor={field.name}>Dates</FieldLabel>
      <Popover onOpenChange={setOpen} open={open}>
        <PopoverTrigger
          aria-invalid={invalid}
          className={cn(
            buttonVariants({ variant: "outline" }),
            "w-full justify-start gap-2 font-normal tabular-nums sm:w-80",
            startsOn === "" && "text-muted-foreground"
          )}
          id={field.name}
        >
          <CalendarIcon aria-hidden="true" className="text-muted-foreground" />
          {datesLabel(startsOn, endsOn, format)}
        </PopoverTrigger>
        <PopoverContent align="start" className="w-auto p-0">
          {ongoing ? (
            <DateCalendar
              defaultMonth={from}
              endMonth={endMonth}
              mode="single"
              onSelect={handleStart}
              selected={from}
              startMonth={startMonth}
              weekStartsOn={format.weekStartsOn}
            />
          ) : (
            <DateCalendar
              defaultMonth={from}
              endMonth={endMonth}
              mode="range"
              onSelect={handleRange}
              selected={{ from, to }}
              startMonth={startMonth}
              weekStartsOn={format.weekStartsOn}
            />
          )}
        </PopoverContent>
      </Popover>
      <Field orientation="horizontal">
        <Checkbox
          checked={ongoing}
          id={NO_END_ID}
          onCheckedChange={handleOngoing}
        />
        <FieldLabel className="font-normal" htmlFor={NO_END_ID}>
          No end date
        </FieldLabel>
      </Field>
      <FieldError errors={messages} />
    </Field>
  );
};
