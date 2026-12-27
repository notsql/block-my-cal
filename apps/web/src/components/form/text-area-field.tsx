import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@bmc/ui/components/field";
import { Textarea } from "@bmc/ui/components/textarea";
import { cn } from "@bmc/ui/lib/utils";
import type { ChangeEvent } from "react";
import { useId } from "react";

import { fieldMessages } from "./field-messages";
import { useFieldContext } from "./form-context";
import { INLINE_INPUT } from "./inline-input";
import { InlineShade } from "./inline-shade";

interface TextAreaFieldProps {
  // Takes the keyboard as it appears, at the end of its text.
  autoFocus?: boolean;
  description?: string;
  inputClassName?: string;
  // Reads as text edited in place: no box, and a placeholder seen instead of the label.
  isInline?: boolean;
  label: string;
  placeholder?: string;
}

const moveCaretToEnd = (textarea: HTMLTextAreaElement | null) => {
  textarea?.setSelectionRange(textarea.value.length, textarea.value.length);
};

export const TextAreaField = ({
  autoFocus,
  description,
  inputClassName,
  isInline = false,
  label,
  placeholder,
}: TextAreaFieldProps) => {
  const field = useFieldContext<string>();
  const id = useId();
  const messages = fieldMessages(field.state.meta.errors);
  const invalid = messages.length > 0;
  const handleChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    field.handleChange(event.target.value);
  };
  const textarea = (
    <Textarea
      aria-invalid={invalid}
      autoFocus={autoFocus}
      className={cn(
        "min-h-9 py-1.75 leading-5",
        isInline && INLINE_INPUT,
        inputClassName
      )}
      id={id}
      name={field.name}
      onBlur={field.handleBlur}
      onChange={handleChange}
      placeholder={placeholder}
      ref={autoFocus ? moveCaretToEnd : undefined}
      rows={1}
      value={field.state.value}
    />
  );

  return (
    <Field data-invalid={invalid}>
      <FieldLabel className={cn(isInline && "sr-only")} htmlFor={id}>
        {label}
      </FieldLabel>
      {isInline ? (
        <InlineShade startsShaded={autoFocus}>{textarea}</InlineShade>
      ) : (
        textarea
      )}
      {description === undefined ? null : (
        <FieldDescription>{description}</FieldDescription>
      )}
      <FieldError errors={messages} />
    </Field>
  );
};
