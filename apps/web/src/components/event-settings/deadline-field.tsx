import { Button } from "@bmc/ui/components/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@bmc/ui/components/field";
import { Input } from "@bmc/ui/components/input";
import { XIcon } from "lucide-react";
import type { ChangeEvent } from "react";

import { DatePicker } from "@/components/form/date-picker";
import { fieldMessages } from "@/components/form/field-messages";
import { useFieldContext } from "@/components/form/form-context";

import { DEFAULT_DEADLINE_TIME } from "./event-form-options";

const TIME_ID = "bulkDeadline-time";

// When bookings close: "YYYY-MM-DDTHH:mm" in the event's time zone, or null for never. An
// emptied time leaves "YYYY-MM-DDT", which the settings' own rules refuse.
export const DeadlineField = () => {
  const field = useFieldContext<string | null>();
  const [date = "", time = DEFAULT_DEADLINE_TIME] = (
    field.state.value ?? ""
  ).split("T");
  const messages = fieldMessages(field.state.meta.errors);
  const invalid = messages.length > 0;
  const lacksTime = time === "";
  const handleDate = (isoDate: string) => {
    field.handleChange(`${isoDate}T${time}`);
  };
  const handleTime = (event: ChangeEvent<HTMLInputElement>) => {
    field.handleChange(`${date}T${event.target.value}`);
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
                invalid={invalid && !lacksTime}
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
          <Input
            aria-invalid={invalid && lacksTime}
            className="tabular-nums"
            disabled={date === ""}
            id={TIME_ID}
            onChange={handleTime}
            type="time"
            value={time}
          />
        </Field>
      </div>
      <FieldDescription>Optional. In the event's time zone.</FieldDescription>
      <FieldError errors={messages} />
    </Field>
  );
};
