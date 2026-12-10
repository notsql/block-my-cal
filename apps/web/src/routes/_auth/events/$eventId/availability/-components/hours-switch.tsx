import { Field, FieldLabel } from "@bmc/ui/components/field";
import { Switch } from "@bmc/ui/components/switch";
import { useId } from "react";

export const HoursSwitch = ({
  checked,
  onCheckedChange,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) => {
  const id = useId();

  return (
    <Field className="w-auto" orientation="horizontal">
      <Switch checked={checked} id={id} onCheckedChange={onCheckedChange} />
      <FieldLabel className="font-normal" htmlFor={id}>
        Show all hours
      </FieldLabel>
    </Field>
  );
};
