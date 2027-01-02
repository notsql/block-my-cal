import { UsersIcon } from "lucide-react";

import { useListMotion } from "@/components/use-list-motion";

import type { Team } from "../../../-components/people-types";
import { SettingsCard } from "../../-components/settings-card";
import { SettingsEmpty } from "../../-components/settings-empty";
import { SettingsHeader } from "../../-components/settings-header";
import { useWideSettings } from "../../-components/use-wide-settings";
import { AddTeamDialog } from "./add-team-dialog";
import { TeamRow } from "./team-row";
import { TEAMS_DESCRIPTION } from "./teams-description";

export const TeamsSection = ({
  eventId,
  teams,
}: {
  eventId: string;
  teams: Team[];
}) => {
  const wide = useWideSettings();
  const list = useListMotion<HTMLUListElement>(teams);
  const isEmpty = teams.length === 0;

  return (
    <AddTeamDialog asRow={!(wide || isEmpty)} eventId={eventId}>
      {(addButton) => (
        <section
          aria-labelledby="teams-heading"
          className="flex flex-1 flex-col"
        >
          <SettingsCard className={isEmpty ? "flex-1" : undefined}>
            <SettingsHeader
              action={wide && !isEmpty ? addButton : null}
              description={TEAMS_DESCRIPTION}
              eventId={eventId}
              id="teams-heading"
              title="Teams"
            />
            {isEmpty ? (
              <SettingsEmpty
                action={addButton}
                hint="Add a team for each group guests can ask to meet. Until then, hosts in All take every booking."
                icon={UsersIcon}
                title="No teams yet"
              />
            ) : (
              <ul className="divide-y border-t" ref={list}>
                {teams.map((team, index) => (
                  <TeamRow index={index} key={team.id} team={team} />
                ))}
                {/* A phone has adding a team as the list's last row. */}
                {wide ? null : <li>{addButton}</li>}
              </ul>
            )}
          </SettingsCard>
        </section>
      )}
    </AddTeamDialog>
  );
};
