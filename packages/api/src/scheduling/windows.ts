import { EventFormat } from "@bmc/models/event";

import { openDuring } from "./open-times";
import { panelAmong } from "./panel";
import { intersect, startsInside } from "./ranges";
import { hostFreeTime, roomFreeTime } from "./slots";
import { compareIds } from "./snapshot-index";
import { servesAny } from "./teams";
import type { EngineMember, Range, Snapshot } from "./types";

// Starts a meeting could be held at, every step from startsAt up to, but not including,
// endsAt, with the same hosts and rooms free for all of them.
export interface MeetingWindow extends Range {
  // The panel to form.
  hostIds: string[];
  // By ID.
  roomIds: string[];
}

// The starts at which one host, one room or the event itself allows the meeting begin or end.
interface Edge {
  among: Set<string>;
  at: number;
  id: string;
  opens: boolean;
}

// What a search has to cover. No further than the hosts' availability, so a guest's range of
// years costs nothing.
const boundsOf = (hosts: EngineMember[], within: Range[]): Range | null => {
  const blocks = hosts.flatMap((host) => host.blocks);
  const startsAt = Math.max(
    within[0]?.startsAt ?? Number.POSITIVE_INFINITY,
    blocks.reduce(
      (first, block) => Math.min(first, block.startsAt),
      Number.POSITIVE_INFINITY
    )
  );
  const endsAt = Math.min(
    within.at(-1)?.endsAt ?? Number.NEGATIVE_INFINITY,
    blocks.reduce(
      (last, block) => Math.max(last, block.endsAt),
      Number.NEGATIVE_INFINITY
    )
  );

  return startsAt < endsAt ? { startsAt, endsAt } : null;
};

// Where a new meeting with these teams could be held, earliest first: wholly inside one of the
// `within` ranges, which are in order and without overlaps, and the event's times. It sweeps
// over the moments when who is free changes, so the work does not grow with the time between.
export const meetingWindows = (
  snapshot: Snapshot,
  wanted: { length: number; needsRoom: boolean; teamIds: string[] },
  within: Range[]
): MeetingWindow[] => {
  const { event } = snapshot;
  const { length, needsRoom, teamIds } = wanted;
  const serving = snapshot.members.filter((member) =>
    servesAny(member, teamIds)
  );
  const bounds = boundsOf(serving, within);

  if (!bounds) {
    return [];
  }

  const edges: Edge[] = [];
  const open = new Set<string>();
  const freeHostIds = new Set<string>();
  const freeRoomIds = new Set<string>();

  const addEdges = (among: Set<string>, id: string, times: Range[]): void => {
    for (const { startsAt, endsAt } of startsInside(times, length)) {
      if (startsAt < bounds.endsAt && endsAt > bounds.startsAt) {
        edges.push(
          { among, id, at: startsAt, opens: true },
          { among, id, at: endsAt, opens: false }
        );
      }
    }
  };

  addEdges(open, "event", intersect(within, openDuring(event, bounds)));

  for (const member of serving) {
    addEdges(freeHostIds, member.id, hostFreeTime(snapshot, member));
  }

  if (needsRoom || event.format !== EventFormat.Online) {
    for (const room of snapshot.rooms) {
      addEdges(freeRoomIds, room.id, roomFreeTime(snapshot, room));
    }
  }

  // At one moment, what closes goes first, so that a host free again at once stays free.
  edges.sort((a, b) => a.at - b.at || Number(a.opens) - Number(b.opens));

  const panels = new Map<string, string[] | null>();

  // The same hosts always form the same panel, so each set of them is weighed once.
  const panelNow = (): string[] | null => {
    const free = serving.filter(({ id }) => freeHostIds.has(id));
    const key = free.map(({ id }) => id).join(",");
    const known = panels.get(key);

    if (known !== undefined) {
      return known;
    }

    const panel = panelAmong(snapshot, free, teamIds);
    panels.set(key, panel);

    return panel;
  };

  const windows: MeetingWindow[] = [];

  for (const [index, { among, at, id, opens }] of edges.entries()) {
    if (opens) {
      among.add(id);
    } else {
      among.delete(id);
    }

    const next = edges[index + 1]?.at;
    const isOver = next === undefined || next === at;

    if (isOver || open.size === 0 || freeHostIds.size === 0) {
      continue;
    }

    if (needsRoom && freeRoomIds.size === 0) {
      continue;
    }

    const hostIds = panelNow();

    if (hostIds) {
      windows.push({
        startsAt: at,
        endsAt: next,
        hostIds,
        roomIds: [...freeRoomIds].sort(compareIds),
      });
    }
  }

  return windows;
};
