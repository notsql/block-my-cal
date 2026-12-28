import type { Team } from "../../../-components/people-types";
import { SettingsBack } from "../../-components/settings-back";
import { useWideSettings } from "../../-components/use-wide-settings";
import { AddTeamDialog } from "./add-team-dialog";
import { TeamRow } from "./team-row";

const TeamList = ({ teams }: { teams: Team[] }) => {
  if (teams.length === 0) {
    return (
      <p className="text-muted-foreground rounded-xl border border-dashed px-4 py-6 text-center text-sm">
        No teams yet.
      </p>
    );
  }

  return (
    <ul className="divide-y rounded-xl border">
      {teams.map((team, index) => (
        <TeamRow index={index} key={team.id} team={team} />
      ))}
    </ul>
  );
};

export const TeamsSection = ({
  eventId,
  teams,
}: {
  eventId: string;
  teams: Team[];
}) => {
  const wide = useWideSettings();

  return (
    <section aria-labelledby="teams-heading" className="flex flex-col gap-4">
      <SettingsBack eventId={eventId} />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <div className="flex flex-col gap-1">
          <h2
            className="text-2xl font-semibold tracking-tight"
            id="teams-heading"
          >
            Teams
          </h2>
          <p className="text-muted-foreground text-sm">
            Guests choose the teams they want to meet. Each meeting has hosts
            from every team the guest picked. Hosts in All fill in when a team
            is short, and take every booking while there are no teams.
          </p>
        </div>
        {wide ? <AddTeamDialog eventId={eventId} /> : null}
      </div>
      {wide ? (
        <TeamList teams={teams} />
      ) : (
        // A phone runs the list edge to edge, with adding a team as its last row.
        <ul className="-mx-5 divide-y border-y">
          {teams.map((team, index) => (
            <TeamRow index={index} key={team.id} team={team} />
          ))}
          <li>
            <AddTeamDialog asRow eventId={eventId} />
          </li>
        </ul>
      )}
    </section>
  );
};
