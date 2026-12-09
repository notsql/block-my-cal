import { freeHosts } from "./slots";
import { byLoad, compareIds } from "./snapshot-index";
import type { EngineMember, EngineTeam, Range, Snapshot } from "./types";

// A host counts for every team they belong to; a host in All belongs to every team.
const serves = (member: EngineMember, teamId: string): boolean =>
  member.allTeams || member.teamIds.includes(teamId);

const inTeam = (member: EngineMember, teamId: string): boolean =>
  member.teamIds.includes(teamId);

// The first item in order without sorting the whole list: one pass per pick.
const first = <T>(
  items: T[],
  compare: (a: T, b: T) => number
): T | undefined => {
  let best: T | undefined;

  for (const item of items) {
    if (best === undefined || compare(item, best) < 0) {
      best = item;
    }
  }

  return best;
};

// Step 2: the hosts for a slot and a set of teams, or null when a team cannot reach the
// event's hostsPerTeam. Hosts in `keep` stay on the panel and count first.
// Teams are filled scarcest first; for each, the team's own hosts come before hosts in
// All, and within those: hosts who cover more of the teams still short (smaller panels
// leave hosts free for other slots), then the least loaded. Extra seats are added by hand.
export const formPanel = (
  snapshot: Snapshot,
  slot: Range,
  teamIds: string[],
  keep: string[] = []
): string[] | null => {
  const wanted = new Set(teamIds);
  const teams = snapshot.teams.filter(({ id }) => wanted.has(id));

  if (teams.length !== wanted.size) {
    return null;
  }

  const { hostsPerTeam } = snapshot.event;
  const free = freeHosts(snapshot, slot);
  const members = new Map(
    snapshot.members.map((member) => [member.id, member])
  );
  const leastLoaded = byLoad(snapshot);
  const scarcity = new Map(
    teams.map(({ id }) => [
      id,
      free.filter((member) => inTeam(member, id)).length,
    ])
  );
  const scarcestFirst = [...teams].sort(
    (a, b) =>
      (scarcity.get(a.id) ?? 0) - (scarcity.get(b.id) ?? 0) ||
      compareIds(a.id, b.id)
  );
  const panel: EngineMember[] = keep.flatMap((id) => {
    const member = members.get(id);

    return member ? [member] : [];
  });
  const onPanel = new Set(panel.map(({ id }) => id));

  const short = (team: EngineTeam): boolean =>
    panel.filter((member) => serves(member, team.id)).length < hostsPerTeam;

  for (const team of scarcestFirst) {
    while (short(team)) {
      const stillShort = teams.filter(short);
      const covering = (member: EngineMember): number =>
        stillShort.filter(({ id }) => serves(member, id)).length;
      const preferred = (a: EngineMember, b: EngineMember): number =>
        covering(b) - covering(a) || leastLoaded(a.id, b.id);
      const available = free.filter(({ id }) => !onPanel.has(id));
      // Hosts in All are a last resort, after every host in the team itself.
      const own = available.filter((member) => inTeam(member, team.id));
      const allRounders = available.filter(
        (member) => !inTeam(member, team.id) && member.allTeams
      );
      const next = first(own.length > 0 ? own : allRounders, preferred);

      if (!next) {
        return null;
      }

      panel.push(next);
      onPanel.add(next.id);
    }
  }

  return panel.map(({ id }) => id);
};
