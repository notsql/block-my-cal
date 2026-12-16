import { isInAll } from "@bmc/models/event-member";

import type { Member, Team } from "../people-types";

export interface TeamChoice {
  allTeams: boolean;
  teamIds: string[];
}

const list = new Intl.ListFormat("en-GB");

// "All", "Mechanical and Software", or "All, Software" for a host in both.
export const teamsLabel = (member: Member, teams: Team[]): string => {
  const names = list.format(
    teams
      .filter((team) => member.teamIds.includes(team.id))
      .map((team) => team.name)
  );

  if (!isInAll(member)) {
    return names;
  }

  return names === "" ? "All" : `All, ${names}`;
};

// A host keeps All while they join or leave a team; one on no team is in All anyway.
export const toggleTeam = (member: Member, teamId: string): TeamChoice => ({
  allTeams: isInAll(member),
  teamIds: member.teamIds.includes(teamId)
    ? member.teamIds.filter((id) => id !== teamId)
    : [...member.teamIds, teamId],
});

export const toggleAll = (member: Member): TeamChoice => ({
  allTeams: !member.allTeams,
  teamIds: member.teamIds,
});
