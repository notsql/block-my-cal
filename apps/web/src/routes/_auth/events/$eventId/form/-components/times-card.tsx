import { CalendarBox } from "@/components/booking/calendar-box";
import { GridLegend } from "@/components/booking/grid-legend";
import { offeredSpan, statesByDay } from "@/components/booking/slot-days";
import { freeTintClass } from "@/components/event/team-hue";
import { SheetCard } from "@/components/sheet-card";
import { AvailabilityGrid } from "@/components/timetable/availability-grid";
import { CELL_MINUTES } from "@/components/timetable/grid-geometry";
import { isLocalTimeZone } from "@/lib/is-local-time-zone";
import { zoneName } from "@/lib/zone-name";
import type { EventDetail } from "../../-components/event-detail";
import { AlwaysAsked } from "./always-asked";
import { exampleTimes, interviewRanges } from "./example-times";

const HEADING = "When are you free?";
const TINT = freeTintClass([0]);

const doNothing = () => undefined;

// The step every guest ends with, drawn with example times. There is nothing to change here.
export const TimesCard = ({ event }: { event: EventDetail }) => {
  const { slotMinutes, timeZone } = event;
  const example = exampleTimes(event);
  const offered = interviewRanges(example.offered, slotMinutes);
  const picked = interviewRanges(example.picked, slotMinutes);
  const zone = isLocalTimeZone(timeZone) ? "" : ` in ${zoneName(timeZone)}`;

  return (
    <section aria-label={HEADING}>
      <SheetCard>
        <div className="md:pt-2">
          <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-2 sm:px-8">
            <h3 className="text-lg font-semibold">{HEADING}</h3>
            <AlwaysAsked className="text-sm" />
          </div>
          <p className="text-muted-foreground px-5 sm:px-8">
            Example times{zone}. Guests pick from the times your teams are free.
          </p>
          {/* On a phone the calendar reaches 16px out, to the card's edges. */}
          <div
            aria-hidden="true"
            className="pointer-events-none flex flex-col gap-3 px-4 pt-3 select-none sm:px-8"
            inert
          >
            <div className="max-sm:px-1">
              <GridLegend tint={TINT} />
            </div>
            {/* Only the top of the calendar, fading into the card. */}
            <div className="relative max-h-52 overflow-hidden max-sm:-mx-4 max-sm:px-4">
              <CalendarBox>
                <AvailabilityGrid
                  blocks={picked}
                  cell={CELL_MINUTES}
                  dayStates={statesByDay(offered, picked, timeZone)}
                  days={example.days}
                  headerTop="top-0"
                  label="Times you can meet"
                  offered={offered}
                  onChange={doNothing}
                  rows={
                    offeredSpan(offered, timeZone, CELL_MINUTES)?.rows ?? []
                  }
                  timeZone={timeZone}
                  tint={TINT}
                />
              </CalendarBox>
              <div className="from-card absolute inset-x-0 bottom-0 h-36 bg-linear-to-t to-transparent" />
            </div>
          </div>
        </div>
      </SheetCard>
    </section>
  );
};
