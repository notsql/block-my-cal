import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@bmc/ui/components/field";
import { Input } from "@bmc/ui/components/input";
import type { ChangeEvent } from "react";

import { fieldMessages } from "./field-messages";
import { useFieldContext } from "./form-context";

interface NumberFieldProps {
  description?: string;
  label: string;
  // Shown when the field is empty; an empty field means "no limit" (null).
  placeholder?: string;
}

export const NumberField = ({
  description,
  label,
  placeholder,
}: NumberFieldProps) => {
  const field = useFieldContext<number | null>();
  const messages = fieldMessages(field.state.meta.errors);
  const invalid = messages.length > 0;
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const { value } = event.target;

    field.handleChange(value === "" ? null : event.target.valueAsNumber);
  };

  return (
    <Field data-invalid={invalid}>
      <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
      <Input
        aria-invalid={invalid}
        className="h-10 w-32 tabular-nums"
        id={field.name}
        inputMode="numeric"
        min={1}
        name={field.name}
        onBlur={field.handleBlur}
        onChange={handleChange}
        placeholder={placeholder}
        type="number"
        value={field.state.value ?? ""}
      />
      {description === undefined ? null : (
        <FieldDescription>{description}</FieldDescription>
      )}
      <FieldError errors={messages} />
    </Field>
  );
};
