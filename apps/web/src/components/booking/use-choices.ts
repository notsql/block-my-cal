import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { orpc } from "@/utils/orpc";

import type { PublicEvent } from "./booking-types";

const NO_TIME = "Pick at least one time that works.";
const TIMES_HEADING = "#times-heading";
const PHONE = "(max-width: 639px)";
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

const matches = (query: string): boolean =>
  typeof window.matchMedia === "function" && window.matchMedia(query).matches;

// An event with one team needs no choosing; one with none books its All team, [].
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
  },
  // From the guest's own link, which may still see the times after the deadline.
  token?: string
) => {
  const [teamIds, setTeamIds] = useState<string[]>(() =>
    startingTeams(event, current.teamIds)
  );
  const [picked, setPicked] = useState<Set<string>>(
    () => new Set(current.slotStarts.map((start) => start.toISOString()))
  );
  const [inEventZone, setInEventZone] = useState(false);
  const [timesError, setTimesError] = useState<string | null>(null);

  // Whether the times can be asked for: no teams is a choice when there are none to make.
  const ready = teamIds.length > 0 || event.teams.length === 0;

  const input = { slug: event.publicSlug, teamIds, token };
  const free = useQuery({
    ...orpc.guestSlot.list.queryOptions({ input }),
    enabled: ready,
  });
  const isNoneFree = free.data?.length === 0;

  // Every time the event allows, for the organiser to find a host for. A failure shows as no
  // times: the server may be older than this page, and not have the procedure.
  const open = useQuery({
    ...orpc.guestSlot.listOpen.queryOptions({ input }),
    enabled: ready && isNoneFree,
    meta: { showsOwnError: true },
    retry: false,
  });
  const openSlots = open.data ?? (open.isError ? [] : undefined);
  const slots = isNoneFree ? openSlots : free.data;

  // Picks for times no longer offered (another team, or taken meanwhile) drop out.
  const chosen = (slots ?? []).filter((start) =>
    picked.has(start.toISOString())
  );

  // Only known once the times for these teams have loaded.
  const droppedCount = slots === undefined ? 0 : picked.size - chosen.length;

  const changePicked = (update: (current: Set<string>) => Set<string>) => {
    setPicked(update);
    setTimesError(null);
  };

  const clearPicked = () => {
    const previous = picked;
    changePicked(() => new Set());
    toast("Times cleared", {
      action: {
        label: "Undo",
        onClick: () => {
          changePicked(() => previous);
        },
      },
    });
  };

  // On a phone the times open below the fold; the first team brings them into view.
  const chooseTeams = (next: string[]) => {
    const first = teamIds.length === 0 && next.length > 0;
    setTeamIds(next);

    if (!(first && matches(PHONE))) {
      return;
    }

    document.querySelector<HTMLElement>(TIMES_HEADING)?.scrollIntoView({
      behavior: matches(REDUCED_MOTION) ? "auto" : "smooth",
      block: "start",
    });
  };

  // Puts saved choices in place of these. Teams the event no longer allows are asked for again.
  // Returns the teams now chosen.
  const restore = (saved: { slotStarts: Date[]; teamIds: string[] }) => {
    const known = event.teams
      .map(({ id }) => id)
      .filter((id) => saved.teamIds.includes(id));
    const tooMany = event.maxTeams !== null && known.length > event.maxTeams;
    const next = startingTeams(event, tooMany ? [] : known);
    setTeamIds(next);
    changePicked(
      () => new Set(saved.slotStarts.map((start) => start.toISOString()))
    );

    return next;
  };

  // Says so beside the times when there is nothing to send.
  const hasTimes = (): boolean => {
    if (chosen.length > 0) {
      return true;
    }

    setTimesError(NO_TIME);
    // The times may sit screens above the button that was pressed.
    document.querySelector<HTMLElement>(TIMES_HEADING)?.focus();

    return false;
  };

  return {
    changePicked,
    chooseTeams,
    chosen,
    clearPicked,
    droppedCount,
    hasTimes,
    inEventZone,
    isNoneFree,
    loadError: free.error,
    picked,
    ready,
    restore,
    setInEventZone,
    slots,
    teamIds,
    timesError,
  };
};

export type Choices = ReturnType<typeof useChoices>;
