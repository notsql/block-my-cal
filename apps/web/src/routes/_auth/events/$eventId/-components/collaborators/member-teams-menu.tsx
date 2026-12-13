import { Button } from "@bmc/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@bmc/ui/components/dropdown-menu";
import { useMutation } from "@tanstack/react-query";
import { ChevronDownIcon, PlusIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { errorMessage } from "@/lib/error-message";
import { orpc } from "@/utils/orpc";

import { NewTeamDialog } from "../../settings/teams/-components/new-team-dialog";
import type { Member, Team } from "../people-types";
import { useRefreshPeople } from "../use-refresh-people";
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
  const [adding, setAdding] = useState(false);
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
  const startAdding = () => {
    setAdding(true);
  };
  // Someone on All teams is on the new one already.
  const added = (team: Team) => {
    setAdding(false);

    if (member.allTeams) {
      return;
    }

    save(toggleTeam(member, teams, team.id));
  };

  return (
    <>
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
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={startAdding}>
            <PlusIcon aria-hidden="true" />
            Add new team…
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <NewTeamDialog
        eventId={member.eventId}
        onAdded={added}
        onOpenChange={setAdding}
        open={adding}
      />
    </>
  );
};
