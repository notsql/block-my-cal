import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@bmc/ui/components/combobox";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@bmc/ui/components/field";

import { fieldMessages } from "./field-messages";
import { useFieldContext } from "./form-context";

const TIME_ZONES = Intl.supportedValuesOf("timeZone");

export const TimeZoneField = ({
  description,
  label,
}: {
  description?: string;
  label: string;
}) => {
  const field = useFieldContext<string>();
  const messages = fieldMessages(field.state.meta.errors);
  const invalid = messages.length > 0;
  const handleChange = (value: string | null) => {
    if (value !== null) {
      field.handleChange(value);
    }
  };

  return (
    <Field data-invalid={invalid}>
      <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
      <Combobox
        items={TIME_ZONES}
        onValueChange={handleChange}
        value={field.state.value}
      >
        <ComboboxInput
          aria-invalid={invalid}
          className="h-10"
          id={field.name}
          placeholder="Search time zones"
        />
        <ComboboxContent>
          <ComboboxEmpty>No time zone matches.</ComboboxEmpty>
          <ComboboxList>
            {(zone: string) => (
              <ComboboxItem key={zone} value={zone}>
                {zone}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
      {description === undefined ? null : (
        <FieldDescription>{description}</FieldDescription>
      )}
      <FieldError errors={messages} />
    </Field>
  );
};
