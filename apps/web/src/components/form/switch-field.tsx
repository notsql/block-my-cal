import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from "@bmc/ui/components/field";
import { Switch } from "@bmc/ui/components/switch";
import { cn } from "@bmc/ui/lib/utils";

import { useFieldContext } from "./form-context";

interface SwitchFieldProps {
  // Shown on and out of reach, while the value keeps what was last chosen.
  alwaysOn?: boolean;
  description?: string;
  // Only as wide as it needs, with the switch right beside its label.
  isCompact?: boolean;
  label: string;
}

export const SwitchField = ({
  alwaysOn = false,
  description,
  isCompact = false,
  label,
}: SwitchFieldProps) => {
  const field = useFieldContext<boolean>();
  const handleChange = (checked: boolean) => {
    field.handleChange(checked);
  };

  return (
    <Field
      className={cn(isCompact && "w-auto")}
      data-disabled={alwaysOn}
      orientation="horizontal"
    >
      <FieldContent className={cn(isCompact && "flex-none")}>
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
