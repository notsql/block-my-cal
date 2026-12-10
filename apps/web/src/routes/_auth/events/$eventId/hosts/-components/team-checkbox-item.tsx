import { DropdownMenuCheckboxItem } from "@bmc/ui/components/dropdown-menu";

import { TeamSwatch } from "@/components/event/team-swatch";

import type { Team } from "../../-components/people-types";

export const TeamCheckboxItem = ({
  checked,
  index,
  onToggle,
  team,
}: {
  checked: boolean;
  index: number;
  onToggle: (teamId: string) => void;
  team: Team;
}) => {
  const handleChange = () => {
    onToggle(team.id);
  };

  return (
    <DropdownMenuCheckboxItem checked={checked} onCheckedChange={handleChange}>
      <TeamSwatch index={index} />
      {team.name}
    </DropdownMenuCheckboxItem>
  );
};
