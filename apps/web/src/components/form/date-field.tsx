import { Field, FieldError, FieldLabel } from "@bmc/ui/components/field";

import { DatePicker } from "./date-picker";
import { fieldMessages } from "./field-messages";
import { useFieldContext } from "./form-context";

export const DateField = ({ label }: { label: string }) => {
  const field = useFieldContext<string>();
  const messages = fieldMessages(field.state.meta.errors);
  const invalid = messages.length > 0;

  return (
    <Field data-invalid={invalid}>
      <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
      <DatePicker
        id={field.name}
        invalid={invalid}
        onChange={field.handleChange}
        value={field.state.value}
      />
      <FieldError errors={messages} />
    </Field>
  );
};
