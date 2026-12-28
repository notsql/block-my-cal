import { TeamSwatch } from "@/components/event/team-swatch";

import type { PublicTeam } from "./booking-types";

// The teams chosen, coloured by their place in the event's list.
export const ReviewTeams = ({
  teamIds,
  teams,
}: {
  teamIds: string[];
  teams: PublicTeam[];
}) => {
  // An event that has gained teams since may have none of this guest's.
  if (!teams.some(({ id }) => teamIds.includes(id))) {
    return (
      <p className="text-muted-foreground text-sm italic">No team chosen</p>
    );
  }

  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
      {teams.map(({ id, name }, index) =>
        teamIds.includes(id) ? (
          <li className="flex items-center gap-1.5" key={id}>
            <TeamSwatch index={index} />
            {name}
          </li>
        ) : null
      )}
    </ul>
  );
};
