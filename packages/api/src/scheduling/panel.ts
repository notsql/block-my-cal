import { freeHosts } from "./slots";
import { byLoad, compareIds, indexOf } from "./snapshot-index";
import { ALL_TEAM, inTeam, serves, servesAny, teamsOf } from "./teams";
import type { EngineMember, EngineTeam, Range, Snapshot } from "./types";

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

// Whether a seat was left empty by hand: a team on the panel has fewer hosts serving it
// than the event's hostsPerTeam, and the panel is smaller than that many per team. A host
// picked by hand from another team still fills a seat.
export const isPanelShort = (
  snapshot: Snapshot,
  teamIds: string[],
  hostIds: string[]
): boolean => {
  const panel = snapshot.members.filter(({ id }) => hostIds.includes(id));
  const teams = teamsOf(teamIds);

  if (hostIds.length >= teams.length * snapshot.event.hostsPerTeam) {
    return false;
  }

  return teams.some(
    (teamId) =>
      panel.filter((member) => serves(member, teamId)).length <
      snapshot.event.hostsPerTeam
  );
};

// Step 2: the hosts for a set of teams from those free, or null when a team cannot reach the
// event's hostsPerTeam. Hosts in `keep` stay on the panel and count first.
// Teams are filled scarcest first; for each, the team's own hosts come before hosts in
// All, and within those: hosts who cover more of the teams still short (smaller panels
// leave hosts free for other slots), then the least loaded. Extra seats are added by hand.
export const panelAmong = (
  snapshot: Snapshot,
  free: EngineMember[],
  teamIds: string[],
  keep: string[] = []
): string[] | null => {
  const wanted = new Set(teamsOf(teamIds));
  const teams: EngineTeam[] =
    teamIds.length === 0
      ? [{ id: ALL_TEAM }]
      : snapshot.teams.filter(({ id }) => wanted.has(id));

  if (teams.length !== wanted.size) {
    return null;
  }

  const { hostsPerTeam } = snapshot.event;
  const { members } = indexOf(snapshot);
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
  const panel: string[] = [];
  const onPanel = new Set<string>();
  // Hosts on the panel serving each chosen team, kept as the panel grows.
  const served = new Map(teams.map(({ id }) => [id, 0]));

  const add = (member: EngineMember): void => {
    panel.push(member.id);
    onPanel.add(member.id);

    for (const { id } of teams) {
      if (serves(member, id)) {
        served.set(id, (served.get(id) ?? 0) + 1);
      }
    }
  };

  const short = (team: EngineTeam): boolean =>
    (served.get(team.id) ?? 0) < hostsPerTeam;

  for (const id of keep) {
    const member = members.get(id);

    if (member) {
      add(member);
    }
  }

  for (const team of scarcestFirst) {
    while (short(team)) {
      const stillShort = teams.filter(short);
      const available = free.filter(({ id }) => !onPanel.has(id));
      // Hosts in All are a last resort, after every host in the team itself.
      const own = available.filter((member) => inTeam(member, team.id));
      const allRounders = available.filter(
        (member) => !inTeam(member, team.id) && serves(member, team.id)
      );
      const candidates = own.length > 0 ? own : allRounders;
      const covering = new Map(
        candidates.map((member) => [
          member.id,
          stillShort.filter(({ id }) => serves(member, id)).length,
        ])
      );
      const preferred = (a: EngineMember, b: EngineMember): number =>
        (covering.get(b.id) ?? 0) - (covering.get(a.id) ?? 0) ||
        leastLoaded(a.id, b.id);
      const next = first(candidates, preferred);

      if (!next) {
        return null;
      }

      add(next);
    }
  }

  return panel;
};

// The panel for a slot. Only hosts serving a chosen team can join, so the rest are never
// checked for freeness.
export const formPanel = (
  snapshot: Snapshot,
  slot: Range,
  teamIds: string[],
  keep: string[] = []
): string[] | null => {
  const serving = snapshot.members.filter((member) =>
    servesAny(member, teamIds)
  );

  return panelAmong(
    snapshot,
    freeHosts(snapshot, slot, serving),
    teamIds,
    keep
  );
};
