import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@bmc/ui/components/field";
import { Textarea } from "@bmc/ui/components/textarea";
import type { ChangeEvent } from "react";
import { useId } from "react";

import { fieldMessages } from "./field-messages";
import { useFieldContext } from "./form-context";

interface TextAreaFieldProps {
  // Takes the keyboard as it appears.
  autoFocus?: boolean;
  description?: string;
  label: string;
}

export const TextAreaField = ({
  autoFocus,
  description,
  label,
}: TextAreaFieldProps) => {
  const field = useFieldContext<string>();
  const id = useId();
  const messages = fieldMessages(field.state.meta.errors);
  const invalid = messages.length > 0;
  const handleChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    field.handleChange(event.target.value);
  };

  return (
    <Field data-invalid={invalid}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Textarea
        aria-invalid={invalid}
        autoFocus={autoFocus}
        className="min-h-9 py-1.75 leading-5"
        id={id}
        name={field.name}
        onBlur={field.handleBlur}
        onChange={handleChange}
        rows={1}
        value={field.state.value}
      />
      {description === undefined ? null : (
        <FieldDescription>{description}</FieldDescription>
      )}
      <FieldError errors={messages} />
    </Field>
  );
};
