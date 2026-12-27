import { CalendarBox } from "@/components/booking/calendar-box";
import { GridLegend } from "@/components/booking/grid-legend";
import {
  slotRanges,
  slotSpan,
  statesByDay,
} from "@/components/booking/slot-days";
import { freeTintClass } from "@/components/event/team-hue";
import { AvailabilityGrid } from "@/components/timetable/availability-grid";
import { cellMinutes } from "@/components/timetable/grid-geometry";
import { zoneName } from "@/lib/zone-name";

import type { EventDetail } from "../../-components/event-detail";
import { AlwaysAsked } from "./always-asked";
import { exampleTimes } from "./example-times";
import { FormCard } from "./form-card";

const HEADING = "When are you free?";
const TINT = freeTintClass([0]);

const doNothing = () => undefined;

// The step every guest ends with, drawn with example times. There is nothing to change here.
export const TimesCard = ({ event }: { event: EventDetail }) => {
  const { slotMinutes, timeZone } = event;
  const { days, offered, picked } = exampleTimes(event);
  const cell = cellMinutes(slotMinutes);

  return (
    <section aria-label={HEADING}>
      <FormCard>
        {/* Greyed by a layer on top, so the calendar's own white edges are greyed too. */}
        <div className="after:bg-foreground/5 relative after:pointer-events-none after:absolute after:inset-0">
          <div className="flex items-center justify-between gap-3 px-5 pt-4 pb-2 sm:px-8 md:px-6">
            <h3 className="text-lg font-semibold">{HEADING}</h3>
            <AlwaysAsked className="text-sm" />
          </div>
          <p className="text-muted-foreground px-5 sm:px-8 md:px-6">
            Example times in {zoneName(timeZone)}. Guests pick from the times
            your teams are free.
          </p>
          {/* On a phone the calendar reaches 16px out, to the card's edges. */}
          <div
            aria-hidden="true"
            className="pointer-events-none flex flex-col gap-3 px-4 pt-3 select-none sm:px-8 md:px-6"
            inert
          >
            <div className="max-sm:px-1">
              <GridLegend tint={TINT} />
            </div>
            {/* Only the top of the calendar, fading into the card. */}
            <div className="relative max-h-52 overflow-hidden max-sm:-mx-4 max-sm:px-4">
              <CalendarBox>
                <AvailabilityGrid
                  blocks={slotRanges(picked, slotMinutes)}
                  cell={cell}
                  dayStates={statesByDay(offered, picked, timeZone)}
                  days={days}
                  headerTop="top-0"
                  label="Times you can meet"
                  offered={slotRanges(offered, slotMinutes)}
                  onChange={doNothing}
                  rows={slotSpan(offered, timeZone, cell)?.rows ?? []}
                  timeZone={timeZone}
                  tint={TINT}
                />
              </CalendarBox>
              <div className="from-card absolute inset-x-0 bottom-0 h-36 bg-linear-to-t to-transparent" />
            </div>
          </div>
        </div>
      </FormCard>
    </section>
  );
};
