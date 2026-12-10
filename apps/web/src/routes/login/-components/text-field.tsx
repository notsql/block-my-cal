import { Field, FieldError, FieldLabel } from "@bmc/ui/components/field";
import { Input } from "@bmc/ui/components/input";
import type { ChangeEvent } from "react";

const fieldErrors = (errors: unknown[]): { message?: string }[] =>
  errors.flatMap((error) =>
    error && typeof error === "object" && "message" in error
      ? [{ message: String(error.message) }]
      : []
  );

interface TextFieldProps {
  autoComplete: string;
  errors: unknown[];
  inputMode?: "email";
  label: string;
  name: string;
  onBlur: () => void;
  onValueChange: (value: string) => void;
  type?: string;
  value: string;
}

export const TextField = ({
  autoComplete,
  errors,
  inputMode,
  label,
  name,
  onBlur,
  onValueChange,
  type = "text",
  value,
}: TextFieldProps) => {
  const messages = fieldErrors(errors);
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    onValueChange(event.target.value);
  };

  return (
    <Field data-invalid={messages.length > 0}>
      <FieldLabel htmlFor={name}>{label}</FieldLabel>
      <Input
        aria-invalid={messages.length > 0}
        autoComplete={autoComplete}
        className="h-10 text-base md:text-sm"
        id={name}
        inputMode={inputMode}
        name={name}
        onBlur={onBlur}
        onChange={handleChange}
        type={type}
        value={value}
      />
      <FieldError errors={messages} />
    </Field>
  );
};
