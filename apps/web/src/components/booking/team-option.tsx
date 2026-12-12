import { Checkbox } from "@bmc/ui/components/checkbox";
import {
  Field,
  FieldContent,
  FieldLabel,
  FieldTitle,
} from "@bmc/ui/components/field";
import { useId } from "react";

import { TeamSwatch } from "@/components/event/team-swatch";

import type { PublicTeam } from "./booking-types";

export const TeamOption = ({
  checked,
  disabled,
  index,
  onCheckedChange,
  team,
}: {
  checked: boolean;
  disabled: boolean;
  index: number;
  onCheckedChange: (teamId: string, checked: boolean) => void;
  team: PublicTeam;
}) => {
  const id = useId();
  const handleChange = (next: boolean) => {
    onCheckedChange(team.id, next);
  };

  // The whole card is the label, so anywhere on it ticks the box.
  return (
    <FieldLabel htmlFor={id}>
      <Field data-disabled={disabled} orientation="horizontal">
        <Checkbox
          checked={checked}
          className="data-disabled:cursor-not-allowed data-disabled:opacity-50"
          disabled={disabled}
          id={id}
          onCheckedChange={handleChange}
        />
        <FieldContent>
          <FieldTitle className="items-center">
            <TeamSwatch index={index} />
            {team.name}
          </FieldTitle>
        </FieldContent>
      </Field>
    </FieldLabel>
  );
};
