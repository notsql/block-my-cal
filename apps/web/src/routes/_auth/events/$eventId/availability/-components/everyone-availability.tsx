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
import { useDayStrip } from "@/components/timetable/use-day-strip";
import { useWideTimetable } from "@/components/timetable/use-wide-timetable";
import { useFormat } from "@/components/use-format";
import { toZonedClockTime } from "@/lib/zoned-clock-time";
import { orpc } from "@/utils/orpc";

import type { EventDetail } from "../../-components/event-detail";
import { AvailabilityFailed } from "./availability-failed";
import { AvailabilityKey } from "./availability-key";
import { AvailabilityLegend } from "./availability-legend";
import { AvailabilityLoading } from "./availability-loading";
import { compareAvailability } from "./compare-availability";
import type { ComparisonPerson } from "./comparison-person";
import { EveryoneCalendar } from "./everyone-calendar";
import { HoursBar } from "./hours-bar";
import { hoursNote } from "./hours-note";
import { HoursSwitch } from "./hours-switch";
import { HoveredSlotProvider } from "./hovered-slot-provider";
import { createTappedSlot } from "./tapped-slot";

// Everyone's saved times together on one calendar, to look at only.
export const EveryoneAvailability = ({
  event,
  people,
}: {
  event: EventDetail;
  people: ComparisonPerson[];
}) => {
  const format = useFormat();
  const wide = useWideTimetable();
  const [allHours, setAllHours] = useState(false);
  const [hiddenIds, setHiddenIds] = useState<string[]>([]);
  // The person under the mouse in the legend, whose times alone are on show.
  const [previewId, setPreviewId] = useState<string | null>(null);
  // Shades fade as the people compared change, but not as the days do: the cells stay and take
  // on other days, so a fade would show the old ones over the new.
  const [fading, setFading] = useState(false);
  const [tappedSlot] = useState(createTappedSlot);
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
  const { strip } = useDayStrip({ days, nextDays, previousDays });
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
        days: strip,
        rows,
        timeZone: event.timeZone,
      }).map((spans) => compareAvailability(blocks, spans, shown))
    : [];

  const changePreview = (id: string | null) => {
    setFading(true);
    setPreviewId(id);
  };
  const changeChecked = (id: string, isChecked: boolean) => {
    setFading(true);
    setHiddenIds((ids) =>
      isChecked ? ids.filter((hidden) => hidden !== id) : [...ids, id]
    );
  };

  const changeAllHours = (isOn: boolean) => {
    setFading(false);
    tappedSlot.clear();
    setAllHours(isOn);
  };
  const moveToNext = () => {
    setFading(false);
    tappedSlot.clear();
    showNext();
  };
  const moveToPrevious = () => {
    setFading(false);
    tappedSlot.clear();
    showPrevious();
  };

  const retry = () => {
    for (const query of failed) {
      query.refetch();
    }
  };

  if (failed.length > 0) {
    return <AvailabilityFailed onRetry={retry} />;
  }

  const hoursSwitch = (
    <HoursSwitch checked={allHours} onCheckedChange={changeAllHours} />
  );
  const legend = (
    <AvailabilityLegend
      blocks={blocks}
      byDay={byDay}
      checked={checked}
      // Room for a focus ring, which scrolling would cut off. A phone has one row, swiped
      // sideways and run to the screen's edges.
      className="max-sm:no-scrollbar -my-1 py-1 max-sm:-mx-5 max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:overscroll-x-contain max-sm:px-5 sm:-mx-1 sm:max-h-24 sm:px-1"
      onCheckedChange={changeChecked}
      onPreviewChange={changePreview}
      people={people}
      previewId={previewId}
    />
  );

  return (
    <div
      className="flex flex-1 flex-col"
      data-fading={fading ? true : undefined}
    >
      <HoveredSlotProvider rows={rows} strip={strip} tappedSlot={tappedSlot}>
        <CalendarPanel
          footer={
            <HoursBar
              leading={
                wide ? (
                  hoursSwitch
                ) : (
                  <div className="flex flex-col gap-2">
                    {loaded ? legend : null}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                      {hoursSwitch}
                      {loaded ? <AvailabilityKey /> : null}
                    </div>
                  </div>
                )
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
                onNext={moveToNext}
                onPrevious={moveToPrevious}
              />
              {wide && loaded ? (
                <div className="flex shrink-0 flex-col gap-2 border-b px-6 pt-2 pb-3">
                  {legend}
                  <AvailabilityKey />
                </div>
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
              onNextDays={hasNext ? moveToNext : undefined}
              onPreviousDays={hasPrevious ? moveToPrevious : undefined}
              opensOn={today}
              people={people}
              previousDays={previousDays}
              rows={rows}
              shown={shown}
              tappedSlot={tappedSlot}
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
