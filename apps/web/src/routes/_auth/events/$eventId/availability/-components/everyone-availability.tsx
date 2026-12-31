import { useQueries } from "@tanstack/react-query";
import { useState } from "react";

import { CalendarPanel } from "@/components/timetable/calendar-panel";
import { CalendarToolbar } from "@/components/timetable/calendar-toolbar";
import { cellMinutes, rowStarts } from "@/components/timetable/grid-geometry";
import { useEventDay } from "@/components/timetable/use-event-day";
import { useFormat } from "@/components/use-format";
import { orpc } from "@/utils/orpc";

import type { EventDetail } from "../../-components/event-detail";
import { AvailabilityFailed } from "./availability-failed";
import { ComparisonLoading } from "./comparison-loading";
import type { ComparisonPerson } from "./comparison-person";
import { ComparisonTable } from "./comparison-table";
import { HoursBar } from "./hours-bar";
import { hoursNote } from "./hours-note";
import { HoursSwitch } from "./hours-switch";

// Everyone's saved times side by side, a day at a time, to look at only.
export const EveryoneAvailability = ({
  event,
  people,
}: {
  event: EventDetail;
  people: ComparisonPerson[];
}) => {
  const format = useFormat();
  const [allHours, setAllHours] = useState(false);
  const { day, hasNext, hasPrevious, showNext, showPrevious } =
    useEventDay(event);
  const saved = useQueries({
    queries: people.map(({ id }) => ({
      ...orpc.availabilityBlock.list.queryOptions({
        input: { eventId: event.id, owner: { memberId: id } },
      }),
      meta: { showsOwnError: true },
    })),
  });

  const cell = cellMinutes(event.slotMinutes);
  const blocks = saved.flatMap(({ data }) =>
    data === undefined ? [] : [data]
  );
  const failed = saved.filter(
    ({ data, isError }) => data === undefined && isError
  );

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
          <CalendarToolbar
            className="max-sm:border-t"
            days={[day]}
            hasNext={hasNext}
            hasPrevious={hasPrevious}
            isDaily
            onNext={showNext}
            onPrevious={showPrevious}
          />
        }
      >
        {blocks.length < people.length ? (
          <ComparisonLoading people={people} />
        ) : (
          <ComparisonTable
            blocks={blocks}
            cell={cell}
            day={day}
            people={people}
            starts={rowStarts(cell, allHours, event)}
            timeZone={event.timeZone}
          />
        )}
      </CalendarPanel>
    </div>
  );
};
