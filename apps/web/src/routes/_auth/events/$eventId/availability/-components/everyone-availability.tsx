import { useQueries } from "@tanstack/react-query";
import { useState } from "react";

import { CalendarPanel } from "@/components/timetable/calendar-panel";
import { CalendarToolbar } from "@/components/timetable/calendar-toolbar";
import { cellSpans } from "@/components/timetable/cell-spans";
import {
  CELL_MINUTES,
  markingRows,
} from "@/components/timetable/grid-geometry";
import { useDayPages } from "@/components/timetable/use-day-pages";
import { useFormat } from "@/components/use-format";
import { toZonedClockTime } from "@/lib/zoned-clock-time";
import { orpc } from "@/utils/orpc";

import type { EventDetail } from "../../-components/event-detail";
import { AvailabilityFailed } from "./availability-failed";
import { AvailabilityLegend } from "./availability-legend";
import { AvailabilityLoading } from "./availability-loading";
import { compareAvailability } from "./compare-availability";
import type { ComparisonPerson } from "./comparison-person";
import { EveryoneCalendar } from "./everyone-calendar";
import { HoursBar } from "./hours-bar";
import { hoursNote } from "./hours-note";
import { HoursSwitch } from "./hours-switch";
import { HoveredSlotProvider } from "./hovered-slot-provider";

// Everyone's saved times together on one calendar, to look at only.
export const EveryoneAvailability = ({
  event,
  people,
}: {
  event: EventDetail;
  people: ComparisonPerson[];
}) => {
  const format = useFormat();
  const [allHours, setAllHours] = useState(false);
  const [hiddenIds, setHiddenIds] = useState<string[]>([]);
  // The person under the mouse in the legend, whose times alone are on show.
  const [previewId, setPreviewId] = useState<string | null>(null);
  const today = toZonedClockTime(new Date(), event.timeZone).slice(0, 10);
  const {
    days,
    hasNext,
    hasPrevious,
    nextDays,
    previousDays,
    showNext,
    showPrevious,
  } = useDayPages({ ...event, opensOn: today });
  const saved = useQueries({
    queries: people.map(({ id }) => ({
      ...orpc.availabilityBlock.list.queryOptions({
        input: { eventId: event.id, owner: { memberId: id } },
      }),
      meta: { showsOwnError: true },
    })),
  });

  const checked = people.map(({ id }) => !hiddenIds.includes(id));
  const blocks = saved.flatMap(({ data }) =>
    data === undefined ? [] : [data]
  );
  const failed = saved.filter(
    ({ data, isError }) => data === undefined && isError
  );

  // With some missing, the shades would be wrong.
  const loaded = blocks.length === people.length;

  // An entry taken away from under the mouse never says the mouse has left it.
  if (
    previewId !== null &&
    !(loaded && people.some(({ id }) => id === previewId))
  ) {
    setPreviewId(null);
  }

  const shown =
    previewId === null ? checked : people.map(({ id }) => id === previewId);
  const rows = markingRows(allHours, event);
  const byDay = loaded
    ? cellSpans({
        cell: CELL_MINUTES,
        days,
        rows,
        timeZone: event.timeZone,
      }).map((spans) => compareAvailability(blocks, spans, shown))
    : [];

  const changeChecked = (id: string, isChecked: boolean) => {
    setHiddenIds((ids) =>
      isChecked ? ids.filter((hidden) => hidden !== id) : [...ids, id]
    );
  };

  const retry = () => {
    for (const query of failed) {
      query.refetch();
    }
  };

  if (failed.length > 0) {
    return <AvailabilityFailed onRetry={retry} />;
  }

  return (
    <div className="flex flex-1 flex-col">
      <HoveredSlotProvider>
        <CalendarPanel
          footer={
            <HoursBar
              leading={
                <HoursSwitch checked={allHours} onCheckedChange={setAllHours} />
              }
              note={hoursNote(event, format)}
            />
          }
          isFlat
          toolbar={
            <>
              <CalendarToolbar
                className="max-sm:border-t"
                days={days}
                hasNext={hasNext}
                hasPrevious={hasPrevious}
                onNext={showNext}
                onPrevious={showPrevious}
              />
              {loaded ? (
                <AvailabilityLegend
                  blocks={blocks}
                  byDay={byDay}
                  checked={checked}
                  onCheckedChange={changeChecked}
                  onPreviewChange={setPreviewId}
                  people={people}
                  previewId={previewId}
                />
              ) : null}
            </>
          }
        >
          {loaded ? (
            <EveryoneCalendar
              byDay={byDay}
              cell={CELL_MINUTES}
              days={days}
              nextDays={nextDays}
              onNextDays={hasNext ? showNext : undefined}
              onPreviousDays={hasPrevious ? showPrevious : undefined}
              opensOn={today}
              people={people}
              previousDays={previousDays}
              rows={rows}
              shown={shown}
              timeZone={event.timeZone}
            />
          ) : (
            <AvailabilityLoading days={days} />
          )}
        </CalendarPanel>
      </HoveredSlotProvider>
    </div>
  );
};
