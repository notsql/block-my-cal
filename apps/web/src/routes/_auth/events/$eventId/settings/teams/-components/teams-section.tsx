import type { Team } from "../../../-components/people-types";
import { AddTeamDialog } from "./add-team-dialog";
import { TeamRow } from "./team-row";

export const TeamsSection = ({
  eventId,
  teams,
}: {
  eventId: string;
  teams: Team[];
}) => (
  <section aria-labelledby="teams-heading" className="flex flex-col gap-4">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold" id="teams-heading">
          Teams
        </h2>
        <p className="text-muted-foreground text-sm">
          Guests choose the teams they want to meet. Each meeting has hosts from
          every team the guest picked.
        </p>
      </div>
      <AddTeamDialog eventId={eventId} />
    </div>
    {teams.length === 0 ? (
      <p className="text-muted-foreground rounded-xl border border-dashed px-4 py-6 text-center text-sm">
        No teams yet.
      </p>
    ) : (
      <ul className="divide-y rounded-xl border">
        {teams.map((team, index) => (
          <TeamRow index={index} key={team.id} team={team} />
        ))}
      </ul>
    )}
  </section>
);
