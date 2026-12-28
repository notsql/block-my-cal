import { Button } from "@bmc/ui/components/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@bmc/ui/components/field";
import { XIcon } from "lucide-react";
import type { ChangeEvent } from "react";
import { useId, useRef } from "react";

import { DatePicker } from "@/components/form/date-picker";
import { fieldMessages } from "@/components/form/field-messages";
import { useFieldContext } from "@/components/form/form-context";
import { TimeInput } from "@/components/form/time-input";

import { DEFAULT_DEADLINE_TIME } from "./event-form-options";

// When bookings close: "YYYY-MM-DDTHH:mm" in the event's time zone, or null for never. An
// emptied time leaves "YYYY-MM-DDT", which the settings' own rules refuse.
export const DeadlineField = () => {
  const field = useFieldContext<string | null>();
  // Its own, as Share can show it over a page that has one too.
  const id = useId();
  const timeId = `${id}-time`;
  const dateRef = useRef<HTMLButtonElement>(null);
  const timeRef = useRef<HTMLInputElement>(null);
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
    dateRef.current?.focus();
    field.handleChange(null);
  };

  return (
    <Field data-invalid={invalid}>
      <div className="flex items-end gap-1">
        <div className="grid min-w-0 flex-1 grid-cols-5 gap-3">
          <Field className="col-span-3">
            <FieldLabel htmlFor={id}>Bookings close on</FieldLabel>
            <DatePicker
              focusAfterPick={timeRef}
              id={id}
              invalid={invalid && !lacksTime}
              onChange={handleDate}
              ref={dateRef}
              value={date}
            />
          </Field>
          <Field className="col-span-2">
            <FieldLabel htmlFor={timeId}>Time</FieldLabel>
            <TimeInput
              aria-invalid={invalid && lacksTime}
              disabled={date === ""}
              id={timeId}
              onChange={handleTime}
              ref={timeRef}
              value={time}
            />
          </Field>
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
      <FieldDescription>Optional. In the event's time zone.</FieldDescription>
      <FieldError errors={messages} />
    </Field>
  );
};
