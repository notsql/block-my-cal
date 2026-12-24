import { Alert, AlertDescription } from "@bmc/ui/components/alert";
import { FieldError } from "@bmc/ui/components/field";
import { Skeleton } from "@bmc/ui/components/skeleton";
import { useState } from "react";

import { AvailabilityGrid } from "@/components/timetable/availability-grid";
import {
  addDays,
  cellMinutes,
  hasNextPage,
  pageDays,
} from "@/components/timetable/grid-geometry";
import type { Range } from "@/components/timetable/ranges";
import { isCovered } from "@/components/timetable/ranges";
import { useDaysPerPage } from "@/components/timetable/use-days-per-page";
import { WeekNav } from "@/components/timetable/week-nav";
import { useFormat } from "@/components/use-format";

import { errorMessage } from "@/lib/error-message";
import type { Format } from "@/lib/format";
import { zoneName } from "@/lib/zone-name";

import { DayStrip } from "./day-strip";
import { GridLegend } from "./grid-legend";
import { PickedTimes } from "./picked-times";
import { groupSlotsByDay, slotRange, slotRanges, slotSpan } from "./slot-days";
import { StepHeading } from "./step-heading";
import { ZoneSwitch } from "./zone-switch";

const plural = new Intl.PluralRules("en-GB");

const EMPTY_CLASS =
  "text-muted-foreground rounded-xl border border-dashed px-4 py-6 text-center text-sm";

// The page asked for, or the last one there is.
const lastPageAtMost = (
  firstDay: string,
  lastDay: string,
  page: number,
  perPage: number
): number => {
  let shown = 0;

  while (shown < page && hasNextPage(firstDay, lastDay, shown, perPage)) {
    shown += 1;
  }

  return shown;
};

const list = new Intl.ListFormat("en-GB", { type: "conjunction" });

// "Showing times when Mechanical and Software are both free."
const sharedNote = (teamNames: string[]): string => {
  const together = teamNames.length === 2 ? "both" : "all";

  return `Showing times when ${list.format(teamNames)} are ${together} free.`;
};

// Every day from the first to the last, free or not.
const daysBetween = (firstDay: string, lastDay: string): string[] => {
  const days: string[] = [];

  for (let day = firstDay; day <= lastDay; day = addDays(day, 1)) {
    days.push(day);
  }

  return days;
};

// Why the timetable ends short of the event's dates, so a disabled arrow isn't a mystery.
const edgeNote = (
  span: { firstDay: string; lastDay: string },
  startsOn: string,
  // An event without an end date never ends short.
  endsOn: string | null,
  { formatDayHeading }: Format
): string | null => {
  const before =
    span.firstDay > startsOn
      ? `before ${formatDayHeading(span.firstDay)}`
      : null;
  const after =
    endsOn !== null && span.lastDay < endsOn
      ? `after ${formatDayHeading(span.lastDay)}`
      : null;
  const edges = [before, after].filter((edge) => edge !== null);

  if (edges.length === 0) {
    return null;
  }

  return `No free times ${edges.join(" or ")}.`;
};

const droppedNote = (count: number): string =>
  plural.select(count) === "one"
    ? "1 time you picked isn't free for these teams, so it's left out."
    : `${count} times you picked aren't free for these teams, so they're left out.`;

export const SlotPicker = ({
  canChooseTeams,
  droppedCount,
  endsOn,
  error,
  eventTimeZone,
  hasTeams,
  inEventZone,
  loadError,
  localTimeZone,
  onInEventZoneChange,
  onPickedChange,
  picked,
  slotMinutes,
  slots,
  startsOn,
  step,
  teamNames,
  tint,
}: {
  canChooseTeams: boolean;
  droppedCount: number;
  endsOn: string | null;
  error: string | null;
  eventTimeZone: string;
  hasTeams: boolean;
  inEventZone: boolean;
  loadError: unknown;
  localTimeZone: string;
  onInEventZoneChange: (inEventZone: boolean) => void;
  onPickedChange: (update: (picked: Set<string>) => Set<string>) => void;
  picked: Set<string>;
  slotMinutes: number;
  slots: Date[] | undefined;
  startsOn: string;
  step: number;
  teamNames: string[];
  // The resting fill of free times, from the chosen teams.
  tint: string;
}) => {
  const format = useFormat();
  const [page, setPage] = useState(0);
  const perPage = useDaysPerPage();
  const shownZone = inEventZone ? eventTimeZone : localTimeZone;
  const offeredStarts = slots ?? [];
  const cell = cellMinutes(slotMinutes);
  const span = slotSpan(offeredStarts, shownZone, cell);
  const offered = slotRanges(offeredStarts, slotMinutes);
  const pickedStarts = offeredStarts.filter((start) =>
    picked.has(start.toISOString())
  );
  const blocks = slotRanges(pickedStarts, slotMinutes);

  // Fewer days after a change of teams or zone: stay on a page that still exists.
  const shownPage =
    span === null
      ? 0
      : lastPageAtMost(span.firstDay, span.lastDay, page, perPage);
  const days =
    span === null
      ? []
      : pageDays(span.firstDay, span.lastDay, shownPage, perPage);

  // The grid speaks in ranges; picks are slot starts. Picks off this list stay put.
  const changeBlocks = (next: Range[]) => {
    onPickedChange((current) => {
      const offeredValues = new Set(
        offeredStarts.map((start) => start.toISOString())
      );
      const kept = [...current].filter((value) => !offeredValues.has(value));
      const nowPicked = offeredStarts
        .filter((start) => isCovered(next, slotRange(start, slotMinutes)))
        .map((start) => start.toISOString());

      return new Set([...kept, ...nowPicked]);
    });
  };

  const showDay = (day: string) => {
    if (span === null) {
      return;
    }

    const index = daysBetween(span.firstDay, day).length - 1;
    setPage(Math.floor(index / perPage));
  };

  const showNext = () => {
    setPage(shownPage + 1);
  };
  const showPrevious = () => {
    setPage(shownPage - 1);
  };

  const body = () => {
    if (!hasTeams) {
      return (
        <p className="text-muted-foreground text-sm">
          Choose who you'd like to meet first.
        </p>
      );
    }

    if (loadError) {
      return (
        <Alert variant="destructive">
          <AlertDescription>
            {errorMessage(loadError, "We couldn't load the times. Try again.")}
          </AlertDescription>
        </Alert>
      );
    }

    if (slots === undefined) {
      return (
        <div className="flex flex-col gap-3">
          <Skeleton className="h-9 w-32" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-9 w-32" />
        </div>
      );
    }

    if (span === null) {
      return (
        <p className={EMPTY_CLASS}>
          {canChooseTeams
            ? "No times are free for these teams. Try choosing others."
            : "No times are free right now. Try the link again later."}
        </p>
      );
    }

    const allDays = daysBetween(span.firstDay, span.lastDay);
    const edge = edgeNote(span, startsOn, endsOn, format);
    const daysOf = (starts: Date[]) =>
      new Set(groupSlotsByDay(starts, shownZone, format).map(({ day }) => day));

    return (
      <div className="flex flex-col gap-3">
        <p className="text-muted-foreground max-w-prose text-sm text-pretty">
          Tap or drag across every time you could make. The more you pick, the
          sooner we can find you a meeting. Times are in {zoneName(shownZone)}.
        </p>
        {teamNames.length > 1 ? (
          <p className="text-sm">{sharedNote(teamNames)}</p>
        ) : null}
        {edge === null ? null : (
          <p className="text-muted-foreground text-sm">{edge}</p>
        )}
        {droppedCount === 0 ? null : (
          <Alert>
            <AlertDescription>{droppedNote(droppedCount)}</AlertDescription>
          </Alert>
        )}
        <GridLegend tint={tint} />
        {allDays.length > perPage ? (
          <DayStrip
            days={allDays}
            freeDays={daysOf(offeredStarts)}
            onPick={showDay}
            pickedDays={daysOf(pickedStarts)}
            shownDays={days}
          />
        ) : null}
        {/* Pinned with the day headings from sm up, so paging stays in reach down a long day.
            A phone has the day strip for that, and keeps the height for the grid. */}
        <div className="bg-card py-1.5 sm:sticky sm:top-0 sm:z-30">
          <WeekNav
            days={days}
            hasNext={hasNextPage(
              span.firstDay,
              span.lastDay,
              shownPage,
              perPage
            )}
            hasPrevious={shownPage > 0}
            onNext={showNext}
            onPrevious={showPrevious}
          />
        </div>
        <AvailabilityGrid
          blocks={blocks}
          cell={cell}
          days={days}
          headerTop="top-0 sm:top-12"
          label="Times you can meet"
          offered={offered}
          onChange={changeBlocks}
          rows={span.rows}
          timeZone={shownZone}
          tint={tint}
        />
        <PickedTimes blocks={blocks} timeZone={shownZone} />
      </div>
    );
  };

  return (
    <section aria-labelledby="times-heading" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <StepHeading focusable id="times-heading" step={step}>
          When are you free?
        </StepHeading>
      </div>
      {localTimeZone === eventTimeZone ? null : (
        <ZoneSwitch
          checked={inEventZone}
          eventTimeZone={eventTimeZone}
          onCheckedChange={onInEventZoneChange}
        />
      )}
      {body()}
      {error === null ? null : <FieldError>{error}</FieldError>}
    </section>
  );
};
