import type { Team } from "../../../-components/people-types";
import { SettingsCard } from "../../-components/settings-card";
import { SettingsHeader } from "../../-components/settings-header";
import { useWideSettings } from "../../-components/use-wide-settings";
import { AddTeamDialog } from "./add-team-dialog";
import { TeamRow } from "./team-row";

const TeamList = ({ teams }: { teams: Team[] }) => {
  if (teams.length === 0) {
    return (
      <p className="text-muted-foreground border-t px-5 py-10 text-center sm:px-8">
        No teams yet.
      </p>
    );
  }

  return (
    <ul className="divide-y border-t">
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
    <section aria-labelledby="teams-heading">
      <SettingsCard>
        <SettingsHeader
          action={wide ? <AddTeamDialog eventId={eventId} /> : null}
          description="Guests choose the teams they want to meet. Each meeting has hosts from every team the guest picked. Hosts in All fill in when a team is short, and take every booking while there are no teams."
          eventId={eventId}
          id="teams-heading"
          title="Teams"
        />
        {wide ? (
          <TeamList teams={teams} />
        ) : (
          // A phone runs the list edge to edge, with adding a team as its last row.
          <ul className="divide-y border-t">
            {teams.map((team, index) => (
              <TeamRow index={index} key={team.id} team={team} />
            ))}
            <li>
              <AddTeamDialog asRow eventId={eventId} />
            </li>
          </ul>
        )}
      </SettingsCard>
    </section>
  );
};
