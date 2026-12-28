import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@bmc/ui/components/field";
import { Input } from "@bmc/ui/components/input";
import { cn } from "@bmc/ui/lib/utils";
import type { ChangeEvent, KeyboardEvent, ReactNode } from "react";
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
  isDisabled?: boolean;
  // Reads as text edited in place: no box, and a placeholder seen instead of the label.
  isInline?: boolean;
  // Larger label text.
  isLarge?: boolean;
  label: string;
  // What Enter does, in place of submitting the form the field is in.
  onEnter?: () => void;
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
  isDisabled = false,
  isInline = false,
  isLarge = false,
  label,
  onEnter,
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
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // Enter also ends a word being composed, as in Japanese.
    if (
      onEnter === undefined ||
      event.key !== "Enter" ||
      event.nativeEvent.isComposing
    ) {
      return;
    }

    event.preventDefault();
    onEnter();
  };
  const plainInput = (
    <Input
      aria-describedby={description === undefined ? undefined : helpId}
      aria-invalid={invalid}
      autoComplete={autoComplete}
      autoFocus={autoFocus}
      className={cn(isInline && INLINE_INPUT, inputClassName)}
      disabled={isDisabled}
      id={id}
      inputMode={inputMode}
      name={field.name}
      onBlur={field.handleBlur}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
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
