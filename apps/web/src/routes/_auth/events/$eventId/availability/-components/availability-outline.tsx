import { Skeleton } from "@bmc/ui/components/skeleton";

import { CalendarPanel } from "@/components/timetable/calendar-panel";

import { AvailabilityHeading } from "./availability-heading";

// The Availability tab's outline: the calendar's panel, or on a phone the calendar alone,
// right under the event bar.
export const AvailabilityOutline = () => (
  <div className="flex flex-1 flex-col max-sm:-mt-6">
    <CalendarPanel
      footer={
        <div className="bg-muted/50 flex justify-between border-t px-6 py-3 max-sm:hidden">
          <Skeleton className="h-9 w-32" />
          <Skeleton className="h-9 w-40" />
        </div>
      }
      heading={<AvailabilityHeading />}
      toolbar={
        <div className="bg-muted/50 flex items-center justify-between border-b px-5 py-3 sm:px-6">
          <Skeleton className="h-6 w-32" />
          <Skeleton className="h-9 w-20" />
        </div>
      }
    >
      <div className="flex h-144 p-5 sm:h-full sm:p-6">
        <Skeleton className="flex-1" />
      </div>
    </CalendarPanel>
  </div>
);
