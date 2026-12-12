import { TeamSwatch } from "@/components/event/team-swatch";
import { WithTooltip } from "@/components/with-tooltip";

import type { Team } from "../people-types";
import { pickTeams } from "../team-names";

// The guest's teams as coloured dots beside their name, each named on hover and to
// screen readers. Every team of several reads as one "All teams".
export const TeamDots = ({
  teamIds,
  teams,
}: {
  teamIds: string[];
  teams: Team[];
}) => {
  const picked = pickTeams(teamIds, teams);

  if (picked === "all") {
    return (
      <WithTooltip label="All teams">
        <span aria-label="All teams" className="flex gap-0.5" role="img">
          {teams.map((team, index) => (
            <TeamSwatch index={index} key={team.id} />
          ))}
        </span>
      </WithTooltip>
    );
  }

  return picked.map(({ index, team }) => (
    <WithTooltip key={team.id} label={team.name}>
      <span aria-label={team.name} className="flex" role="img">
        <TeamSwatch index={index} />
      </span>
    </WithTooltip>
  ));
};
