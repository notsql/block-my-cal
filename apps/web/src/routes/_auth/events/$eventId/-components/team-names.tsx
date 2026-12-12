import { TeamSwatch } from "@/components/event/team-swatch";

import type { Team } from "./people-types";

export interface PickedTeam {
  index: number;
  team: Team;
}

// The teams to name, each with its place in the event's list for its colour, as on the
// Teams tab; "all" when every team of several is picked, since naming each says less.
export const pickTeams = (
  teamIds: string[],
  teams: Team[]
): PickedTeam[] | "all" => {
  const picked = teams
    .map((team, index) => ({ index, team }))
    .filter(({ team }) => teamIds.includes(team.id));

  if (teams.length > 1 && picked.length === teams.length) {
    return "all";
  }

  return picked;
};

export const TeamNames = ({
  teamIds,
  teams,
}: {
  teamIds: string[];
  teams: Team[];
}) => {
  const picked = pickTeams(teamIds, teams);

  if (picked === "all") {
    return <span>All teams</span>;
  }

  if (picked.length === 0) {
    return null;
  }

  return (
    <ul className="flex flex-wrap items-center gap-x-3 gap-y-1">
      {picked.map(({ index, team }) => (
        <li className="flex items-center gap-1.5" key={team.id}>
          <TeamSwatch index={index} />
          {team.name}
        </li>
      ))}
    </ul>
  );
};
