import { Field, FieldError, FieldLabel } from "@bmc/ui/components/field";

import { DateTrigger } from "./date-trigger";
import { fieldMessages } from "./field-messages";
import { useFieldContext } from "./form-context";

// A date's button and messages. The Popover around it holds the calendar, which other dates can
// share, and tells them apart by their buttons' ids: the fields' names.
export const DateField = ({
  disabled = false,
  label,
}: {
  disabled?: boolean;
  label: string;
}) => {
  const field = useFieldContext<string | null>();
  const messages = fieldMessages(field.state.meta.errors);
  const invalid = messages.length > 0;

  return (
    <Field data-disabled={disabled} data-invalid={invalid}>
      <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
      <DateTrigger
        disabled={disabled}
        id={field.name}
        invalid={invalid}
        value={field.state.value ?? ""}
      />
      <FieldError errors={messages} />
    </Field>
  );
};
