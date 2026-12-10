import type { PublicTeam } from "./booking-types";
import { TeamOption } from "./team-option";

const plural = new Intl.PluralRules("en-GB");

const limitNote = (maxTeams: number | null): string => {
  if (maxTeams === null) {
    return "Choose as many as you like.";
  }

  return plural.select(maxTeams) === "one"
    ? "Choose 1 team."
    : `Choose up to ${maxTeams} teams.`;
};

export const TeamPicker = ({
  maxTeams,
  onChange,
  teamIds,
  teams,
}: {
  maxTeams: number | null;
  onChange: (teamIds: string[]) => void;
  teamIds: string[];
  teams: PublicTeam[];
}) => {
  const full = maxTeams !== null && teamIds.length >= maxTeams;

  // Kept in the event's order, so the same choice always asks for the same times.
  const changeTeam = (teamId: string, checked: boolean) => {
    onChange(
      teams
        .map(({ id }) => id)
        .filter((id) => (id === teamId ? checked : teamIds.includes(id)))
    );
  };

  return (
    <section aria-labelledby="teams-heading" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-semibold" id="teams-heading">
          Who would you like to meet?
        </h2>
        <p className="text-muted-foreground text-sm">{limitNote(maxTeams)}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {teams.map((team) => {
          const checked = teamIds.includes(team.id);

          return (
            <TeamOption
              checked={checked}
              disabled={full && !checked}
              key={team.id}
              onCheckedChange={changeTeam}
              team={team}
            />
          );
        })}
      </div>
    </section>
  );
};
