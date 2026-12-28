import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
} from "@bmc/ui/components/field";
import { Switch } from "@bmc/ui/components/switch";
import { cn } from "@bmc/ui/lib/utils";
import { useId } from "react";

import { useFieldContext } from "./form-context";

interface SwitchFieldProps {
  description?: string;
  // Only as wide as it needs, with the switch right beside its label.
  isCompact?: boolean;
  label: string;
  // Shown this way and out of reach, while the value keeps what was last chosen.
  lockedTo?: boolean;
}

export const SwitchField = ({
  description,
  isCompact = false,
  label,
  lockedTo,
}: SwitchFieldProps) => {
  const field = useFieldContext<boolean>();
  // Its own, as Share can show it over a page that has one too.
  const id = useId();
  const isLocked = lockedTo !== undefined;
  const handleChange = (checked: boolean) => {
    field.handleChange(checked);
  };

  return (
    <Field
      className={cn(isCompact && "w-auto")}
      data-disabled={isLocked}
      orientation="horizontal"
    >
      <FieldContent className={cn(isCompact && "flex-none")}>
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        {description === undefined ? null : (
          <FieldDescription>{description}</FieldDescription>
        )}
      </FieldContent>
      <Switch
        checked={lockedTo ?? field.state.value}
        disabled={isLocked}
        id={id}
        name={field.name}
        onCheckedChange={handleChange}
      />
    </Field>
  );
};
