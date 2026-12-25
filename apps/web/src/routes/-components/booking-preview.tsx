import { CardContent } from "@bmc/ui/components/card";
import { BookingHeader } from "@/components/booking/booking-header";
import { CalendarBox } from "@/components/booking/calendar-box";
import { GridLegend } from "@/components/booking/grid-legend";
import { GuestCard } from "@/components/booking/guest-card";
import {
  slotRanges,
  slotSpan,
  statesByDay,
} from "@/components/booking/slot-days";
import { freeTintClass } from "@/components/event/team-hue";
import { AvailabilityGrid } from "@/components/timetable/availability-grid";
import { cellMinutes } from "@/components/timetable/grid-geometry";

import {
  SAMPLE_DAYS,
  SAMPLE_EVENT,
  SAMPLE_PICKED,
  SAMPLE_SLOTS,
} from "./booking-preview-data";

const ignore = () => undefined;
const tint = freeTintClass([0, 1]);
const cell = cellMinutes(SAMPLE_EVENT.slotMinutes);
const rows = slotSpan(SAMPLE_SLOTS, SAMPLE_EVENT.timeZone, cell)?.rows ?? [];
const offered = slotRanges(SAMPLE_SLOTS, SAMPLE_EVENT.slotMinutes);
const picked = SAMPLE_SLOTS.filter((start) =>
  SAMPLE_PICKED.has(start.toISOString())
);
const blocks = slotRanges(picked, SAMPLE_EVENT.slotMinutes);
const dayStates = statesByDay(SAMPLE_SLOTS, picked, SAMPLE_EVENT.timeZone);

// The real booking page's header and grid, drawn with a sample event inside a plain browser frame.
export const BookingPreview = () => (
  <figure
    aria-label="Sample of a guest's booking page"
    className="flex flex-col gap-3"
  >
    <div
      aria-hidden="true"
      className="bg-background pointer-events-none overflow-hidden rounded-xl border select-none"
      inert
    >
      <div className="flex items-center gap-4 border-b px-4 py-3">
        <span className="flex gap-1.5">
          <span className="bg-border size-2.5 rounded-full" />
          <span className="bg-border size-2.5 rounded-full" />
          <span className="bg-border size-2.5 rounded-full" />
        </span>
        <span className="bg-muted text-muted-foreground mx-auto rounded-md px-4 py-1 text-xs">
          /book/{SAMPLE_EVENT.publicSlug}
        </span>
      </div>
      <div className="bg-muted/50 flex justify-center px-4 pt-8 sm:p-5">
        <GuestCard>
          <BookingHeader event={SAMPLE_EVENT} titleAs="p" />
          <CardContent className="flex flex-col gap-3 px-4 sm:px-8">
            <GridLegend tint={tint} />
            <CalendarBox>
              <AvailabilityGrid
                blocks={blocks}
                cell={cell}
                dayStates={dayStates}
                days={SAMPLE_DAYS}
                headerTop="top-0"
                label="Times you can meet"
                offered={offered}
                onChange={ignore}
                rows={rows}
                timeZone={SAMPLE_EVENT.timeZone}
                tint={tint}
              />
            </CalendarBox>
          </CardContent>
        </GuestCard>
      </div>
    </div>
    <figcaption className="text-muted-foreground text-sm">
      Sample event. Names are made up.
    </figcaption>
  </figure>
);
