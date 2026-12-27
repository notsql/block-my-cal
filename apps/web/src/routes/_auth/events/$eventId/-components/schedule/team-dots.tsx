import { TeamSwatch } from "@/components/event/team-swatch";
import { WithTooltip } from "@/components/with-tooltip";

import type { Team } from "../people-types";
import { pickTeams } from "../team-names";

// The guest's teams as coloured dots beside their name, each named on hover and to
// screen readers. Every team of several reads as one "Every team"; no team is All.
// An event with no teams shows none.
export const TeamDots = ({
  teamIds,
  teams,
}: {
  teamIds: string[];
  teams: Team[];
}) => {
  if (teams.length === 0) {
    return null;
  }

  const picked = pickTeams(teamIds, teams);

  if (picked === "all") {
    return (
      <WithTooltip label="All">
        <span aria-label="All" className="flex" role="img">
          <span className="bg-muted-foreground size-2.5 shrink-0 rounded-full" />
        </span>
      </WithTooltip>
    );
  }

  if (picked === "every") {
    return (
      <WithTooltip label="Every team">
        <span aria-label="Every team" className="flex gap-0.5" role="img">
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
