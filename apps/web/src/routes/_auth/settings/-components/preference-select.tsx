import { Field, FieldLabel } from "@bmc/ui/components/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@bmc/ui/components/select";
import { useId } from "react";

import type { PreferenceOption } from "./preference-options";

export const PreferenceSelect = <Value extends string>({
  disabled,
  label,
  onChange,
  options,
  value,
}: {
  disabled: boolean;
  label: string;
  onChange: (value: Value) => void;
  options: PreferenceOption<Value>[];
  value: Value;
}) => {
  const id = useId();
  const handleChange = (next: unknown) => {
    const picked = options.find((option) => option.value === next);

    if (picked === undefined || picked.value === value) {
      return;
    }

    onChange(picked.value);
  };

  return (
    <Field data-disabled={disabled} orientation="horizontal">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select
        disabled={disabled}
        items={options}
        onValueChange={handleChange}
        value={value}
      >
        <SelectTrigger className="w-36 tabular-nums" id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem
              className="tabular-nums"
              key={option.value}
              value={option.value}
            >
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
};
