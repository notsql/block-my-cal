import { isInAll } from "@bmc/models/event-member";

import type { Member, Team } from "../people-types";
import type { Meeting } from "./meeting-types";

export interface HostGroup {
  // The team's place in the event's list, for its swatch; null for All and other teams.
  index: number | null;
  key: string;
  label: string;
  members: Member[];
}

const ALL_TEAMS = "all-teams";
const OTHER_TEAMS = "other-teams";

// The choices for a seat under a heading each: the meeting's own teams in the event's
// order, then hosts in All, then hosts from other teams picked by hand. A host on several
// of the meeting's teams is listed under the first.
export const hostGroups = (
  meeting: Meeting,
  teams: Team[],
  choices: Member[],
  others: Member[]
): HostGroup[] => {
  const groupOf = (member: Member): string => {
    if (others.includes(member)) {
      return OTHER_TEAMS;
    }

    return (
      meeting.teamIds.find((id) => member.teamIds.includes(id)) ?? ALL_TEAMS
    );
  };
  const inGroup = (key: string): Member[] =>
    choices.filter((member) => groupOf(member) === key);

  const groups: HostGroup[] = [
    ...teams.flatMap((team, index) =>
      meeting.teamIds.includes(team.id)
        ? [{ index, key: team.id, label: team.name, members: inGroup(team.id) }]
        : []
    ),
    {
      index: null,
      key: ALL_TEAMS,
      label: "All",
      members: inGroup(ALL_TEAMS),
    },
    {
      index: null,
      key: OTHER_TEAMS,
      label: "Other teams",
      members: inGroup(OTHER_TEAMS),
    },
  ];

  return groups.filter(({ members }) => members.length > 0);
};

export const nameOf = (person: {
  email: string;
  name: string | null;
}): string => person.name ?? person.email;

// The hues of a host's dot in a seat's list: the team they are listed or seated for, else every team for a
// host in All, else the teams of a host picked from another team.
export const swatchIndexes = (
  teamIndex: number | null,
  member: Member,
  teams: Team[]
): number[] => {
  if (teamIndex !== null) {
    return [teamIndex];
  }

  if (isInAll(member)) {
    return teams.map((_, index) => index);
  }

  return teams.flatMap((team, index) =>
    member.teamIds.includes(team.id) ? [index] : []
  );
};
