import type { Member, Team } from "../../-components/people-types";

export interface TeamChoice {
  allTeams: boolean;
  teamIds: string[];
}

export const teamsLabel = (member: Member, teams: Team[]): string => {
  if (member.allTeams) {
    return "All teams";
  }

  const names = teams
    .filter((team) => member.teamIds.includes(team.id))
    .map((team) => team.name);

  return names.length === 0
    ? "No teams"
    : new Intl.ListFormat("en-GB").format(names);
};

// Unticking one team while on "All teams" keeps every other team.
export const toggleTeam = (
  member: Member,
  teams: Team[],
  teamId: string
): TeamChoice => {
  if (member.allTeams) {
    return {
      allTeams: false,
      teamIds: teams
        .filter((team) => team.id !== teamId)
        .map((team) => team.id),
    };
  }

  if (member.teamIds.includes(teamId)) {
    return {
      allTeams: false,
      teamIds: member.teamIds.filter((id) => id !== teamId),
    };
  }

  return { allTeams: false, teamIds: [...member.teamIds, teamId] };
};
