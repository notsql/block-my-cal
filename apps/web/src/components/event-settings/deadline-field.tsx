import { Button } from "@bmc/ui/components/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@bmc/ui/components/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@bmc/ui/components/select";
import { XIcon } from "lucide-react";

import { DatePicker } from "@/components/form/date-picker";
import { fieldMessages } from "@/components/form/field-messages";
import { useFieldContext } from "@/components/form/form-context";
import { useFormat } from "@/components/use-format";
import { toClock } from "@/lib/format";
import { minutesOfDay } from "@/lib/zoned-clock-time";

import { DEFAULT_DEADLINE_TIME } from "./event-form-options";

const TIME_ID = "bulkDeadline-time";
const STEP_MINUTES = 15;
const MINUTES_PER_DAY = 24 * 60;
// 00:00, 00:15 … 23:45: always 24-hour in the value, shown the way the person chose.
const TIMES = Array.from(
  { length: MINUTES_PER_DAY / STEP_MINUTES },
  (_, step) => toClock(step * STEP_MINUTES)
);

// When bookings close: "YYYY-MM-DDTHH:mm" in the event's time zone, or null for never.
export const DeadlineField = () => {
  const field = useFieldContext<string | null>();
  const { formatTime } = useFormat();
  const [date = "", time = DEFAULT_DEADLINE_TIME] = (
    field.state.value ?? ""
  ).split("T");
  const messages = fieldMessages(field.state.meta.errors);
  const invalid = messages.length > 0;
  const timeLabel = (clock: string) => formatTime(minutesOfDay(clock));
  const handleDate = (isoDate: string) => {
    field.handleChange(`${isoDate}T${time}`);
  };
  const handleTime = (picked: unknown) => {
    if (typeof picked !== "string") {
      return;
    }

    field.handleChange(`${date}T${picked}`);
  };
  const handleClear = () => {
    // Moved first, as the button that has focus goes with the date.
    document.querySelector<HTMLElement>(`#${field.name}`)?.focus();
    field.handleChange(null);
  };

  return (
    <Field data-invalid={invalid}>
      <div className="grid grid-cols-3 gap-3">
        <Field className="col-span-2">
          <FieldLabel htmlFor={field.name}>Bookings close on</FieldLabel>
          <div className="flex gap-1">
            <div className="min-w-0 flex-1">
              <DatePicker
                id={field.name}
                invalid={invalid}
                onChange={handleDate}
                value={date}
              />
            </div>
            {date === "" ? null : (
              <Button
                aria-label="Clear closing date"
                onClick={handleClear}
                size="icon"
                type="button"
                variant="ghost"
              >
                <XIcon aria-hidden="true" />
              </Button>
            )}
          </div>
        </Field>
        <Field>
          <FieldLabel htmlFor={TIME_ID}>Time</FieldLabel>
          <Select
            disabled={date === ""}
            onValueChange={handleTime}
            value={time}
          >
            <SelectTrigger className="w-full tabular-nums" id={TIME_ID}>
              <SelectValue>{timeLabel}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {TIMES.map((option) => (
                <SelectItem
                  className="tabular-nums"
                  key={option}
                  value={option}
                >
                  {timeLabel(option)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>
      <FieldDescription>Optional. In the event's time zone.</FieldDescription>
      <FieldError errors={messages} />
    </Field>
  );
};
