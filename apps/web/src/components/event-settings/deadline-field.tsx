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

import { DatePicker } from "@/components/form/date-picker";
import { fieldMessages } from "@/components/form/field-messages";
import { useFieldContext } from "@/components/form/form-context";
import { formatTime } from "@/lib/format";

import { DEFAULT_DEADLINE_TIME } from "./event-form-options";

const TIME_ID = "bulkDeadline-time";
const STEP_MINUTES = 15;
const MINUTES_PER_DAY = 24 * 60;
// 00:00, 00:15 … 23:45 — always 24-hour, whatever the browser's locale.
const TIMES = Array.from(
  { length: MINUTES_PER_DAY / STEP_MINUTES },
  (_, step) => formatTime(step * STEP_MINUTES)
);

// When bulk bookings close: "YYYY-MM-DDTHH:mm" in the event's time zone.
export const DeadlineField = () => {
  const field = useFieldContext<string | null>();
  const [date = "", time = DEFAULT_DEADLINE_TIME] = (
    field.state.value ?? ""
  ).split("T");
  const messages = fieldMessages(field.state.meta.errors);
  const invalid = messages.length > 0;
  const handleDate = (isoDate: string) => {
    field.handleChange(`${isoDate}T${time}`);
  };
  const handleTime = (picked: unknown) => {
    if (typeof picked !== "string") {
      return;
    }

    field.handleChange(`${date}T${picked}`);
  };

  return (
    <Field data-invalid={invalid}>
      <div className="grid grid-cols-3 gap-3">
        <Field className="col-span-2">
          <FieldLabel htmlFor={field.name}>Bookings close on</FieldLabel>
          <DatePicker
            id={field.name}
            invalid={invalid}
            onChange={handleDate}
            value={date}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={TIME_ID}>Time</FieldLabel>
          <Select onValueChange={handleTime} value={time}>
            <SelectTrigger className="w-full tabular-nums" id={TIME_ID}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TIMES.map((option) => (
                <SelectItem
                  className="tabular-nums"
                  key={option}
                  value={option}
                >
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>
      <FieldDescription>In the event's time zone.</FieldDescription>
      <FieldError errors={messages} />
    </Field>
  );
};
