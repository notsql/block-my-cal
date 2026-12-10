import { Button } from "@bmc/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@bmc/ui/components/dropdown-menu";
import { useMutation } from "@tanstack/react-query";
import { ChevronDownIcon } from "lucide-react";
import { toast } from "sonner";

import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";
import type { Member, Team } from "../../-components/people-types";
import { useRefreshPeople } from "../../-components/use-refresh-people";
import type { TeamChoice } from "./member-teams";
import { teamsLabel, toggleTeam } from "./member-teams";
import { TeamCheckboxItem } from "./team-checkbox-item";

// Which teams this person interviews for.
export const MemberTeamsMenu = ({
  member,
  teams,
}: {
  member: Member;
  teams: Team[];
}) => {
  const refresh = useRefreshPeople();
  const setTeams = useMutation(
    orpc.eventMember.setTeams.mutationOptions({
      onSuccess: refresh,
      onError: (error) => {
        toast.error(errorMessage(error, "We couldn't change their teams."));
      },
    })
  );
  const label = teamsLabel(member, teams);
  const save = (choice: TeamChoice) => {
    setTeams.mutate({
      eventId: member.eventId,
      memberId: member.id,
      ...choice,
    });
  };
  const toggle = (teamId: string) => {
    save(toggleTeam(member, teams, teamId));
  };
  const toggleAll = () => {
    save({ allTeams: !member.allTeams, teamIds: [] });
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            aria-label={`Teams for ${member.email}: ${label}`}
            className="max-w-48 justify-between"
            variant="outline"
          />
        }
      >
        <span className="truncate">{label}</span>
        <ChevronDownIcon aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuCheckboxItem
          checked={member.allTeams}
          onCheckedChange={toggleAll}
        >
          All teams
        </DropdownMenuCheckboxItem>
        {teams.length > 0 ? <DropdownMenuSeparator /> : null}
        {teams.map((team, index) => (
          <TeamCheckboxItem
            checked={member.allTeams || member.teamIds.includes(team.id)}
            index={index}
            key={team.id}
            onToggle={toggle}
            team={team}
          />
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
