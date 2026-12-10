import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { orpc } from "@/utils/orpc";

import type { PublicEvent } from "./booking-types";

const NO_TIME = "Pick at least one time that works.";

// An event with one team needs no choosing.
const startingTeams = (event: PublicEvent, teamIds: string[]): string[] => {
  if (teamIds.length > 0) {
    return teamIds;
  }

  return event.teams.length === 1 ? event.teams.map(({ id }) => id) : [];
};

// The teams and times a guest is choosing, and the times on offer for those teams.
export const useChoices = (
  event: PublicEvent,
  current: { slotStarts: Date[]; teamIds: string[] } = {
    slotStarts: [],
    teamIds: [],
  }
) => {
  const [teamIds, setTeamIds] = useState<string[]>(() =>
    startingTeams(event, current.teamIds)
  );
  const [picked, setPicked] = useState<Set<string>>(
    () => new Set(current.slotStarts.map((start) => start.toISOString()))
  );
  const [inEventZone, setInEventZone] = useState(false);
  const [timesError, setTimesError] = useState<string | null>(null);

  const slots = useQuery({
    ...orpc.guestSlot.list.queryOptions({
      input: { slug: event.publicSlug, teamIds },
    }),
    enabled: teamIds.length > 0,
  });

  // Picks for times no longer offered (another team, or taken meanwhile) drop out.
  const chosen = (slots.data ?? []).filter((start) =>
    picked.has(start.toISOString())
  );

  const changePicked = (update: (current: Set<string>) => Set<string>) => {
    setPicked(update);
    setTimesError(null);
  };

  // Says so beside the times when there is nothing to send.
  const hasTimes = (): boolean => {
    if (chosen.length > 0) {
      return true;
    }

    setTimesError(NO_TIME);

    return false;
  };

  return {
    changePicked,
    chosen,
    hasTimes,
    inEventZone,
    picked,
    setInEventZone,
    setTeamIds,
    slots,
    teamIds,
    timesError,
  };
};

export type Choices = ReturnType<typeof useChoices>;
