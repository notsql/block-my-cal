import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import type { Range } from "@/components/timetable/ranges";
import {
  intersectRanges,
  mergeRanges,
  removeRange,
} from "@/components/timetable/ranges";
import { orpc } from "@/utils/orpc";

import type { PublicEvent } from "./booking-types";
import { lengthText } from "./interview-text";

const NO_TIME = "Pick at least one time that works.";
const TIMES_HEADING = "#times-heading";
const MS_PER_MINUTE = 60_000;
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
  current: { teamIds: string[]; times: Range[] } = { teamIds: [], times: [] },
  // From the guest's own link, which may still see the times after the deadline.
  token?: string
) => {
  const [teamIds, setTeamIds] = useState<string[]>(() =>
    startingTeams(event, current.teamIds)
  );
  // Everything marked, on offer for these teams or not.
  const [marks, setMarks] = useState<Range[]>(() => mergeRanges(current.times));
  const [inEventZone, setInEventZone] = useState(false);
  const [timesError, setTimesError] = useState<string | null>(null);

  // Whether the times can be asked for: no teams is a choice when there are none to make.
  const ready = teamIds.length > 0 || event.teams.length === 0;

  const input = { slug: event.publicSlug, teamIds, token };
  const times = useQuery({
    ...orpc.guestSlot.listTimes.queryOptions({ input }),
    enabled: ready,
  });
  // While nobody is free, every time the event allows, for the organiser to find a host for.
  const isNoneFree = times.data?.isNoneFree === true;
  const offered = times.data?.times;

  // Marks for times no longer offered (another team, or taken meanwhile) drop out.
  const chosen = intersectRanges(marks, offered ?? []);

  // Only known once the times for these teams have loaded.
  const droppedCount =
    offered === undefined
      ? 0
      : marks.filter((mark) => intersectRanges([mark], offered).length === 0)
          .length;

  const changeMarks = (next: Range[]) => {
    setMarks(next);
    setTimesError(null);
  };

  // Those not on offer stay as they are.
  const changeChosen = (next: Range[]) => {
    const others = (offered ?? []).reduce(removeRange, marks);
    changeMarks(mergeRanges([...others, ...next]));
  };

  const clearPicked = () => {
    const previous = marks;
    changeMarks([]);
    toast("Times cleared", {
      action: {
        label: "Undo",
        onClick: () => {
          changeMarks(previous);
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
  const restore = (saved: { teamIds: string[]; times: Range[] }) => {
    const known = event.teams
      .map(({ id }) => id)
      .filter((id) => saved.teamIds.includes(id));
    const tooMany = event.maxTeams !== null && known.length > event.maxTeams;
    const next = startingTeams(event, tooMany ? [] : known);
    setTeamIds(next);
    changeMarks(mergeRanges(saved.times));

    return next;
  };

  // Says so beside the times when no interview fits them.
  const hasTimes = (): boolean => {
    const length = event.slotMinutes * MS_PER_MINUTE;
    const fits = chosen.some(
      ({ endsAt, startsAt }) => endsAt.getTime() - startsAt.getTime() >= length
    );

    if (fits) {
      return true;
    }

    setTimesError(
      chosen.length === 0
        ? NO_TIME
        : `Pick at least ${lengthText(event.slotMinutes)} in a row.`
    );
    // The times may sit screens above the button that was pressed.
    document.querySelector<HTMLElement>(TIMES_HEADING)?.focus();

    return false;
  };

  return {
    changeChosen,
    chooseTeams,
    chosen,
    clearPicked,
    droppedCount,
    hasTimes,
    inEventZone,
    isNoneFree,
    loadError: times.error,
    marks,
    offered,
    ready,
    restore,
    setInEventZone,
    teamIds,
    timesError,
  };
};

export type Choices = ReturnType<typeof useChoices>;
