import { Field, FieldLabel } from "@bmc/ui/components/field";
import { Switch } from "@bmc/ui/components/switch";
import { useId } from "react";

import { zoneName } from "@/lib/zone-name";

export const ZoneSwitch = ({
  checked,
  eventTimeZone,
  onCheckedChange,
}: {
  checked: boolean;
  eventTimeZone: string;
  onCheckedChange: (checked: boolean) => void;
}) => {
  const id = useId();

  return (
    <Field className="w-auto" orientation="horizontal">
      <Switch checked={checked} id={id} onCheckedChange={onCheckedChange} />
      <FieldLabel className="font-normal" htmlFor={id}>
        Show times in {zoneName(eventTimeZone)}
      </FieldLabel>
    </Field>
  );
};
