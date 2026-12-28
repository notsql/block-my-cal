import { Field, FieldError, FieldLabel } from "@bmc/ui/components/field";
import type { ChangeEvent } from "react";

import { fieldMessages } from "./field-messages";
import { useFieldContext } from "./form-context";
import { TimeInput } from "./time-input";

// An optional "HH:mm": null when left blank.
export const TimeField = ({ label }: { label: string }) => {
  const field = useFieldContext<string | null>();
  const messages = fieldMessages(field.state.meta.errors);
  const invalid = messages.length > 0;
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const { value } = event.target;

    field.handleChange(value === "" ? null : value);
  };

  return (
    <Field data-invalid={invalid}>
      <FieldLabel
        className="text-muted-foreground font-normal"
        htmlFor={field.name}
      >
        {label}
      </FieldLabel>
      <TimeInput
        aria-invalid={invalid}
        id={field.name}
        name={field.name}
        onBlur={field.handleBlur}
        onChange={handleChange}
        value={field.state.value ?? ""}
      />
      <FieldError errors={messages} />
    </Field>
  );
};
