import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@bmc/ui/components/field";
import { Input } from "@bmc/ui/components/input";
import { cn } from "@bmc/ui/lib/utils";
import type { ChangeEvent, ReactNode } from "react";
import { useId } from "react";

import { fieldMessages } from "./field-messages";
import { useFieldContext } from "./form-context";
import { INLINE_INPUT } from "./inline-input";
import { InlineShade } from "./inline-shade";

interface TextFieldProps {
  action?: ReactNode;
  autoComplete?: string;
  // Takes the keyboard as it appears.
  autoFocus?: boolean;
  description?: string;
  inputClassName?: string;
  inputMode?: "email" | "numeric" | "url";
  // Reads as text edited in place: no box, and a placeholder seen instead of the label.
  isInline?: boolean;
  // Larger label text.
  isLarge?: boolean;
  label: string;
  placeholder?: string;
  type?: "email" | "text";
}

export const TextField = ({
  action,
  autoComplete,
  autoFocus,
  description,
  inputClassName,
  inputMode,
  isInline = false,
  isLarge = false,
  label,
  placeholder,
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
  const plainInput = (
    <Input
      aria-describedby={description === undefined ? undefined : helpId}
      aria-invalid={invalid}
      autoComplete={autoComplete}
      autoFocus={autoFocus}
      className={cn(isInline && INLINE_INPUT, inputClassName)}
      id={id}
      inputMode={inputMode}
      name={field.name}
      onBlur={field.handleBlur}
      onChange={handleChange}
      placeholder={placeholder}
      type={type}
      value={field.state.value}
    />
  );
  const input = isInline ? (
    <InlineShade startsShaded={autoFocus}>{plainInput}</InlineShade>
  ) : (
    plainInput
  );

  return (
    <Field data-invalid={invalid}>
      <FieldLabel
        className={cn(isInline && "sr-only", isLarge && "text-base")}
        htmlFor={id}
      >
        {label}
      </FieldLabel>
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
