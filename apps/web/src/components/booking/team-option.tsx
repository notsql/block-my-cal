import { Checkbox } from "@bmc/ui/components/checkbox";
import { Field, FieldLabel } from "@bmc/ui/components/field";
import { useId } from "react";

import type { PublicTeam } from "./booking-types";

export const TeamOption = ({
  checked,
  disabled,
  onCheckedChange,
  team,
}: {
  checked: boolean;
  disabled: boolean;
  onCheckedChange: (teamId: string, checked: boolean) => void;
  team: PublicTeam;
}) => {
  const id = useId();
  const handleChange = (next: boolean) => {
    onCheckedChange(team.id, next);
  };

  return (
    <Field data-disabled={disabled} orientation="horizontal">
      <Checkbox
        checked={checked}
        className="data-disabled:cursor-not-allowed data-disabled:opacity-50"
        disabled={disabled}
        id={id}
        onCheckedChange={handleChange}
      />
      <FieldLabel className="font-normal" htmlFor={id}>
        {team.name}
      </FieldLabel>
    </Field>
  );
};
