import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@bmc/ui/components/field";
import { Input } from "@bmc/ui/components/input";
import type { ChangeEvent, ReactNode } from "react";
import { useId } from "react";

import { fieldMessages } from "./field-messages";
import { useFieldContext } from "./form-context";

interface TextFieldProps {
  action?: ReactNode;
  autoComplete?: string;
  // Takes the keyboard as it appears.
  autoFocus?: boolean;
  description?: string;
  inputMode?: "email" | "numeric" | "url";
  label: string;
  type?: "email" | "text";
}

export const TextField = ({
  action,
  autoComplete,
  autoFocus,
  description,
  inputMode,
  label,
  type = "text",
}: TextFieldProps) => {
  const field = useFieldContext<string>();
  // Unique per input, so two forms on one page never share an id.
  const id = useId();
  const helpId = `${id}-help`;
  const messages = fieldMessages(field.state.meta.errors);
  const invalid = messages.length > 0;
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    field.handleChange(event.target.value);
  };
  const input = (
    <Input
      aria-describedby={description === undefined ? undefined : helpId}
      aria-invalid={invalid}
      autoComplete={autoComplete}
      autoFocus={autoFocus}
      id={id}
      inputMode={inputMode}
      name={field.name}
      onBlur={field.handleBlur}
      onChange={handleChange}
      type={type}
      value={field.state.value}
    />
  );

  return (
    <Field data-invalid={invalid}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {action === undefined ? (
        input
      ) : (
        // The action shares the input's row, so the two line up exactly.
        <div className="flex gap-2">
          {input}
          {action}
        </div>
      )}
      {description === undefined ? null : (
        <FieldDescription id={helpId}>{description}</FieldDescription>
      )}
      <FieldError errors={messages} />
    </Field>
  );
};
