import { TeamSwatch } from "@/components/event/team-swatch";

import type { Team } from "../../-components/people-types";

export const GuestTeams = ({
  teamIds,
  teams,
}: {
  teamIds: string[];
  teams: Team[];
}) => {
  // Colours follow the team's place in the event's list, as on the Teams tab.
  const picked = teams
    .map((team, index) => ({ index, team }))
    .filter(({ team }) => teamIds.includes(team.id));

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
