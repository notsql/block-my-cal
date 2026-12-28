import { Alert, AlertDescription } from "@bmc/ui/components/alert";
import { FieldError } from "@bmc/ui/components/field";
import { Skeleton } from "@bmc/ui/components/skeleton";
import type { ReactNode } from "react";
import { useState } from "react";

import { cellMinutes } from "@/components/timetable/grid-geometry";
import type { Range } from "@/components/timetable/ranges";
import { isCovered } from "@/components/timetable/ranges";
import { useWideTimetable } from "@/components/timetable/use-wide-timetable";
import { useFormat } from "@/components/use-format";

import { errorMessage } from "@/lib/error-message";
import type { Format } from "@/lib/format";

import { GridLegend } from "./grid-legend";
import { PickedTimes } from "./picked-times";
import { SlotCalendar } from "./slot-calendar";
import { slotRange, slotRanges, slotSpan, statesByDay } from "./slot-days";
import { StepHeading } from "./step-heading";
import { ZoneSwitch } from "./zone-switch";

const plural = new Intl.PluralRules("en-GB");

const EMPTY_CLASS =
  "text-muted-foreground rounded-xl border border-dashed px-4 py-6 text-center text-sm";

const list = new Intl.ListFormat("en-GB", { type: "conjunction" });

// "Showing times when Mechanical and Software are both free."
const sharedNote = (teamNames: string[]): string => {
  const together = teamNames.length === 2 ? "both" : "all";

  return `Showing times when ${list.format(teamNames)} are ${together} free.`;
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
  facts,
  hasTeams,
  inEventZone,
  loadError,
  localTimeZone,
  noTimesHint = "Try the link again later.",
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
  // What the times are for, under the heading.
  facts: ReactNode;
  hasTeams: boolean;
  inEventZone: boolean;
  loadError: unknown;
  localTimeZone: string;
  // What to do while no time is free, unless other teams can be chosen.
  noTimesHint?: string;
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
  const wide = useWideTimetable();
  const [page, setPage] = useState(0);
  const shownZone = inEventZone ? eventTimeZone : localTimeZone;
  const offeredStarts = slots ?? [];
  const cell = cellMinutes(slotMinutes);
  const span = slotSpan(offeredStarts, shownZone, cell);
  const offered = slotRanges(offeredStarts, slotMinutes);
  const pickedStarts = offeredStarts.filter((start) =>
    picked.has(start.toISOString())
  );
  const blocks = slotRanges(pickedStarts, slotMinutes);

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
            : `No times are free right now. ${noTimesHint}`}
        </p>
      );
    }

    const edge = edgeNote(span, startsOn, endsOn, format);
    return (
      <div className="flex flex-col gap-3">
        <p className="text-muted-foreground max-w-prose text-sm text-pretty">
          {wide
            ? "Tap or drag across every time you could make"
            : "Tap every time you could make and drag its handles to pick more"}
          , or tap a date to pick its whole day. The more you pick, the sooner
          we can find you a meeting.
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
        <SlotCalendar
          blocks={blocks}
          cell={cell}
          dayStates={statesByDay(offeredStarts, pickedStarts, shownZone)}
          offered={offered}
          onChange={changeBlocks}
          onPageChange={setPage}
          page={page}
          span={span}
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
      {facts}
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
