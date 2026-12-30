import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { CalendarPanel } from "@/components/timetable/calendar-panel";
import { CalendarToolbar } from "@/components/timetable/calendar-toolbar";
import { cellMinutes, rowStarts } from "@/components/timetable/grid-geometry";
import { ReadOnlyGrid } from "@/components/timetable/read-only-grid";
import { useDayPages } from "@/components/timetable/use-day-pages";
import { useFormat } from "@/components/use-format";
import { orpc } from "@/utils/orpc";

import type { EventDetail } from "../../-components/event-detail";
import type { Member } from "../../-components/people-types";
import { nameOf } from "../../-components/schedule/host-groups";
import { AvailabilityFailed } from "./availability-failed";
import { AvailabilityLoading } from "./availability-loading";
import { AvailabilityMessage } from "./availability-message";
import { HoursBar } from "./hours-bar";
import { hoursNote } from "./hours-note";
import { HoursSwitch } from "./hours-switch";

// Another member's saved times, to look at only. The days and hours on show stay put from one
// member to the next, so they can be compared.
export const MemberAvailability = ({
  event,
  member,
}: {
  event: EventDetail;
  member: Member;
}) => {
  const format = useFormat();
  const [allHours, setAllHours] = useState(false);
  const {
    days,
    hasNext,
    hasPrevious,
    nextDays,
    previousDays,
    showNext,
    showPrevious,
  } = useDayPages(event);
  const saved = useQuery({
    ...orpc.availabilityBlock.list.queryOptions({
      input: { eventId: event.id, owner: { memberId: member.id } },
    }),
    meta: { showsOwnError: true },
  });

  const cell = cellMinutes(event.slotMinutes);
  const name = nameOf(member);

  const retry = () => {
    saved.refetch();
  };

  if (saved.data === undefined && saved.isError) {
    return <AvailabilityFailed onRetry={retry} />;
  }

  if (saved.data?.length === 0) {
    return (
      <AvailabilityMessage>
        {`${name} hasn't marked any availability yet.`}
      </AvailabilityMessage>
    );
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
            days={days}
            hasNext={hasNext}
            hasPrevious={hasPrevious}
            onNext={showNext}
            onPrevious={showPrevious}
          />
        }
      >
        {saved.data === undefined ? (
          <AvailabilityLoading days={days} />
        ) : (
          <ReadOnlyGrid
            blocks={saved.data}
            cell={cell}
            days={days}
            headerTop="top-23.25 sm:top-0"
            label={`Availability for ${name}`}
            nextDays={nextDays}
            onNextDays={hasNext ? showNext : undefined}
            onPreviousDays={hasPrevious ? showPrevious : undefined}
            previousDays={previousDays}
            rows={rowStarts(cell, allHours, event)}
            timeZone={event.timeZone}
          />
        )}
      </CalendarPanel>
    </div>
  );
};
