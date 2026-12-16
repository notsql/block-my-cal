import { isInAll } from "@bmc/models/event-member";

import type { EngineMember } from "./types";

// A guest or meeting with no teams is for the All team. Inside the engine it is one more
// team, under an id no real team has, so panels and checks treat it like any other.
export const ALL_TEAM = "all";

export const teamsOf = (teamIds: string[]): string[] =>
  teamIds.length === 0 ? [ALL_TEAM] : teamIds;

export const inTeam = (member: EngineMember, teamId: string): boolean =>
  teamId === ALL_TEAM ? isInAll(member) : member.teamIds.includes(teamId);

// A host in All also fills a seat on any team, after the team's own hosts.
export const serves = (member: EngineMember, teamId: string): boolean =>
  isInAll(member) || inTeam(member, teamId);

export const servesAny = (member: EngineMember, teamIds: string[]): boolean =>
  teamsOf(teamIds).some((teamId) => serves(member, teamId));

// Team sets travel as a key; the All team's key is empty.
export const teamsOfKey = (key: string): string[] =>
  key === "" ? [] : key.split(",");
