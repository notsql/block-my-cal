import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from "@bmc/ui/components/field";
import { Switch } from "@bmc/ui/components/switch";

import { useFieldContext } from "./form-context";

interface SwitchFieldProps {
  description?: string;
  label: string;
}

export const SwitchField = ({ description, label }: SwitchFieldProps) => {
  const field = useFieldContext<boolean>();
  const handleChange = (checked: boolean) => {
    field.handleChange(checked);
  };

  return (
    <Field orientation="horizontal">
      <FieldContent>
        <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
        {description === undefined ? null : (
          <FieldDescription>{description}</FieldDescription>
        )}
      </FieldContent>
      <Switch
        checked={field.state.value}
        id={field.name}
        name={field.name}
        onCheckedChange={handleChange}
      />
    </Field>
  );
};
