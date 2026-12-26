import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from "@bmc/ui/components/field";
import { Switch } from "@bmc/ui/components/switch";

import { useFieldContext } from "./form-context";

interface SwitchFieldProps {
  // Shown on and out of reach, while the value keeps what was last chosen.
  alwaysOn?: boolean;
  description?: string;
  label: string;
}

export const SwitchField = ({
  alwaysOn = false,
  description,
  label,
}: SwitchFieldProps) => {
  const field = useFieldContext<boolean>();
  const handleChange = (checked: boolean) => {
    field.handleChange(checked);
  };

  return (
    <Field data-disabled={alwaysOn} orientation="horizontal">
      <FieldContent>
        <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
        {description === undefined ? null : (
          <FieldDescription>{description}</FieldDescription>
        )}
      </FieldContent>
      <Switch
        checked={alwaysOn || field.state.value}
        disabled={alwaysOn}
        id={field.name}
        name={field.name}
        onCheckedChange={handleChange}
      />
    </Field>
  );
};
