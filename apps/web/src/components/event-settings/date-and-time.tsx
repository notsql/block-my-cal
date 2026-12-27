import { Field, FieldError, FieldLabel } from "@bmc/ui/components/field";
import { Input } from "@bmc/ui/components/input";
import type { ChangeEvent, ComponentProps } from "react";

import { DatePicker } from "@/components/form/date-picker";
import { fieldMessages } from "@/components/form/field-messages";

interface FormField<Value> {
  handleChange: (value: Value) => void;
  name: string;
  state: { meta: { errors: unknown[] }; value: Value };
}

type PickerProps = Omit<
  ComponentProps<typeof DatePicker>,
  "disabled" | "id" | "invalid" | "value"
>;

// A date, and an optional "HH:mm" beside it: null, when left blank, for the whole day.
export const DateAndTime = ({
  date,
  dateLabel,
  disabled = false,
  time,
  timeLabel,
  ...pickerProps
}: PickerProps & {
  date: Pick<FormField<string | null>, "name" | "state">;
  dateLabel: string;
  disabled?: boolean;
  time: FormField<string | null | undefined>;
  timeLabel: string;
}) => {
  const dateMessages = fieldMessages(date.state.meta.errors);
  const timeMessages = fieldMessages(time.state.meta.errors);
  const isDateInvalid = dateMessages.length > 0;
  const isTimeInvalid = timeMessages.length > 0;

  const changeTime = (event: ChangeEvent<HTMLInputElement>) => {
    const { value } = event.target;

    time.handleChange(value === "" ? null : value);
  };

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="grid grid-cols-5 gap-3">
        <Field
          className="col-span-3"
          data-disabled={disabled}
          data-invalid={isDateInvalid}
        >
          <FieldLabel htmlFor={date.name}>{dateLabel}</FieldLabel>
          <DatePicker
            {...pickerProps}
            disabled={disabled}
            id={date.name}
            invalid={isDateInvalid}
            value={date.state.value ?? ""}
          />
        </Field>
        <Field
          className="col-span-2"
          data-disabled={disabled}
          data-invalid={isTimeInvalid}
        >
          <FieldLabel htmlFor={time.name}>{timeLabel}</FieldLabel>
          <Input
            aria-invalid={isTimeInvalid}
            className="tabular-nums"
            disabled={disabled}
            id={time.name}
            onChange={changeTime}
            type="time"
            value={time.state.value ?? ""}
          />
        </Field>
      </div>
      {/* Under both, as the time is too narrow for a sentence. */}
      <FieldError errors={dateMessages} />
      <FieldError errors={timeMessages} />
    </div>
  );
};
