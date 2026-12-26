import { Field, FieldDescription, FieldLabel } from "@bmc/ui/components/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@bmc/ui/components/select";
import { cn } from "@bmc/ui/lib/utils";
import { useId } from "react";

import { useFieldContext } from "@/components/form/form-context";

export const SelectField = <Value extends string>({
  autoFocus,
  description,
  disabled = false,
  finalFocus,
  isLabelHidden = false,
  items,
  label,
}: {
  // Takes the keyboard as it appears.
  autoFocus?: boolean;
  description?: string;
  disabled?: boolean;
  // What has focus once the list closes; true for the select itself.
  finalFocus?: () => HTMLElement | true;
  // Left for screen readers only.
  isLabelHidden?: boolean;
  items: { label: string; value: Value }[];
  label: string;
}) => {
  const field = useFieldContext<Value>();
  const id = useId();
  const helpId = `${id}-help`;
  const handleChange = (picked: unknown) => {
    const item = items.find(({ value }) => value === picked);

    if (item !== undefined) {
      field.handleChange(item.value);
    }
  };

  return (
    <Field>
      <FieldLabel className={cn(isLabelHidden && "sr-only")} htmlFor={id}>
        {label}
      </FieldLabel>
      <Select
        disabled={disabled}
        items={items}
        onValueChange={handleChange}
        value={field.state.value}
      >
        <SelectTrigger
          aria-describedby={description === undefined ? undefined : helpId}
          autoFocus={autoFocus}
          className="w-full"
          id={id}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent finalFocus={finalFocus}>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {description === undefined ? null : (
        <FieldDescription id={helpId}>{description}</FieldDescription>
      )}
    </Field>
  );
};
