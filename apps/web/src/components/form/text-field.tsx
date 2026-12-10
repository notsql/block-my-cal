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

interface TextFieldProps {
  autoComplete?: string;
  description?: string;
  inputMode?: "email";
  label: string;
  type?: "email" | "password" | "text";
}

export const TextField = ({
  autoComplete,
  description,
  inputMode,
  label,
  type = "text",
}: TextFieldProps) => {
  const field = useFieldContext<string>();
  const messages = fieldMessages(field.state.meta.errors);
  const invalid = messages.length > 0;
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    field.handleChange(event.target.value);
  };

  return (
    <Field data-invalid={invalid}>
      <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
      <Input
        aria-invalid={invalid}
        autoComplete={autoComplete}
        className="h-10"
        id={field.name}
        inputMode={inputMode}
        name={field.name}
        onBlur={field.handleBlur}
        onChange={handleChange}
        type={type}
        value={field.state.value}
      />
      {description === undefined ? null : (
        <FieldDescription>{description}</FieldDescription>
      )}
      <FieldError errors={messages} />
    </Field>
  );
};
