import { Alert, AlertDescription } from "@bmc/ui/components/alert";
import { FieldError } from "@bmc/ui/components/field";
import { Skeleton } from "@bmc/ui/components/skeleton";
import type { ReactNode } from "react";
import { useMemo, useState } from "react";

import { CELL_MINUTES } from "@/components/timetable/grid-geometry";
import type { Range } from "@/components/timetable/ranges";
import { useWideTimetable } from "@/components/timetable/use-wide-timetable";

import { errorMessage } from "@/lib/error-message";

import { GridLegend } from "./grid-legend";
import { PickedTimes } from "./picked-times";
import { SlotCalendar } from "./slot-calendar";
import { offeredSpan, statesByDay } from "./slot-days";
import { SlotNotes } from "./slot-notes";
import { StepHeading } from "./step-heading";
import { ZoneSwitch } from "./zone-switch";

const plural = new Intl.PluralRules("en-GB");

const EMPTY_CLASS =
  "text-muted-foreground rounded-xl border border-dashed px-4 py-6 text-center text-sm";

const droppedNote = (count: number): string =>
  plural.select(count) === "one"
    ? "1 time you picked isn't free for these teams, so it's left out."
    : `${count} times you picked aren't free for these teams, so they're left out.`;

export const SlotPicker = ({
  canChooseTeams,
  chosen,
  droppedCount,
  endsOn,
  error,
  eventTimeZone,
  facts,
  hasTeams,
  inEventZone,
  isNoneFree,
  loadError,
  localTimeZone,
  noTimesHint = "Try the link again later.",
  offered,
  onChange,
  onInEventZoneChange,
  slotMinutes,
  startsOn,
  step,
  teamNames,
  tint,
}: {
  canChooseTeams: boolean;
  // The guest's marks among the times on offer.
  chosen: Range[];
  droppedCount: number;
  endsOn: string | null;
  error: string | null;
  eventTimeZone: string;
  // What the times are for, under the heading.
  facts: ReactNode;
  hasTeams: boolean;
  inEventZone: boolean;
  // Nobody is free, so the times on offer are every time the event allows.
  isNoneFree: boolean;
  loadError: unknown;
  localTimeZone: string;
  // What to do while no time is free, unless other teams can be chosen.
  noTimesHint?: string;
  // Undefined until they have loaded.
  offered: Range[] | undefined;
  onChange: (chosen: Range[]) => void;
  onInEventZoneChange: (inEventZone: boolean) => void;
  slotMinutes: number;
  startsOn: string;
  step?: number;
  teamNames: string[];
  // The resting fill of free times, from the chosen teams.
  tint: string;
}) => {
  const wide = useWideTimetable();
  const [page, setPage] = useState(0);
  const shownZone = inEventZone ? eventTimeZone : localTimeZone;
  // A long event can offer many times, so these are not worked out again at each pick.
  const span = useMemo(
    () => offeredSpan(offered ?? [], shownZone, CELL_MINUTES),
    [offered, shownZone]
  );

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

    if (offered === undefined) {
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

    return (
      <div className="flex flex-col gap-3">
        <p className="text-muted-foreground max-w-prose text-sm text-pretty">
          {wide
            ? "Drag across every time you could make, or click to mark one interview's length"
            : "Tap every time you could make and drag its handles to change it"}
          , or tap a date to pick its whole day. The more you pick, the sooner
          we can find you a meeting.
        </p>
        <SlotNotes
          canChooseTeams={canChooseTeams}
          endsOn={endsOn}
          isNoneFree={isNoneFree}
          span={span}
          startsOn={startsOn}
          teamNames={teamNames}
        />
        {droppedCount === 0 ? null : (
          <Alert>
            <AlertDescription>{droppedNote(droppedCount)}</AlertDescription>
          </Alert>
        )}
        <GridLegend
          freeLabel={isNoneFree ? "Can pick" : undefined}
          tint={tint}
        />
        <SlotCalendar
          blocks={chosen}
          cell={CELL_MINUTES}
          dayStates={statesByDay(offered, chosen, shownZone)}
          interviewMinutes={slotMinutes}
          offered={offered}
          onChange={onChange}
          onPageChange={setPage}
          page={page}
          span={span}
          timeZone={shownZone}
          tint={tint}
        />
        <PickedTimes blocks={chosen} timeZone={shownZone} />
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
