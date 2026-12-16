import type { PublicTeam } from "./booking-types";
import { StepHeading } from "./step-heading";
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
  step,
  teamIds,
  teams,
}: {
  maxTeams: number | null;
  onChange: (teamIds: string[]) => void;
  step: number;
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
        <StepHeading focusable id="teams-heading" step={step}>
          Who would you like to meet?
        </StepHeading>
        <p className="text-muted-foreground max-w-prose text-sm text-pretty">
          {limitNote(maxTeams)}{" "}
          {maxTeams === 1 ? null : (
            <span>
              Pick more than one and you meet them together, at a time they all
              share.
            </span>
          )}
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {teams.map((team, index) => {
          const checked = teamIds.includes(team.id);

          return (
            <TeamOption
              checked={checked}
              disabled={full && !checked}
              index={index}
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
