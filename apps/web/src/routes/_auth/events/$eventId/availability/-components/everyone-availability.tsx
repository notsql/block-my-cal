import { useQueries } from "@tanstack/react-query";
import { useState } from "react";

import { CalendarPanel } from "@/components/timetable/calendar-panel";
import { CalendarToolbar } from "@/components/timetable/calendar-toolbar";
import { cellMinutes, rowStarts } from "@/components/timetable/grid-geometry";
import { useDayPages } from "@/components/timetable/use-day-pages";
import { useFormat } from "@/components/use-format";
import { toZonedClockTime } from "@/lib/zoned-clock-time";
import { orpc } from "@/utils/orpc";

import type { EventDetail } from "../../-components/event-detail";
import { AvailabilityFailed } from "./availability-failed";
import { AvailabilityLegend } from "./availability-legend";
import { AvailabilityLoading } from "./availability-loading";
import type { ComparisonPerson } from "./comparison-person";
import { EveryoneCalendar } from "./everyone-calendar";
import { HoursBar } from "./hours-bar";
import { hoursNote } from "./hours-note";
import { HoursSwitch } from "./hours-switch";

// Everyone's saved times side by side on one calendar, to look at only.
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
  const cell = cellMinutes(event.slotMinutes);
  const blocks = saved.flatMap(({ data }) =>
    data === undefined ? [] : [data]
  );
  const failed = saved.filter(
    ({ data, isError }) => data === undefined && isError
  );

  // With some missing, the tint would be wrong.
  const loaded = blocks.length === people.length;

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
                checked={checked}
                onCheckedChange={changeChecked}
                people={people}
              />
            ) : null}
          </>
        }
      >
        {loaded ? (
          <EveryoneCalendar
            blocks={blocks}
            cell={cell}
            checked={checked}
            days={days}
            nextDays={nextDays}
            onNextDays={hasNext ? showNext : undefined}
            onPreviousDays={hasPrevious ? showPrevious : undefined}
            opensOn={today}
            people={people}
            previousDays={previousDays}
            rows={rowStarts(cell, allHours, event)}
            timeZone={event.timeZone}
          />
        ) : (
          <AvailabilityLoading days={days} />
        )}
      </CalendarPanel>
    </div>
  );
};
