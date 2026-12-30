import { Skeleton } from "@bmc/ui/components/skeleton";

import { CalendarPanel } from "@/components/timetable/calendar-panel";

import { AvailabilityHeading } from "./availability-heading";
import { AvailabilitySheet } from "./availability-sheet";

// The Availability tab's outline: its title, tabs and calendar in one card, or on a
// phone the tabs and calendar alone, right under the event bar.
export const AvailabilityOutline = () => (
  <div className="flex flex-1 flex-col max-sm:-mt-6">
    <AvailabilitySheet
      heading={<AvailabilityHeading />}
      tabs={<Skeleton className="h-9 w-64 max-sm:w-full" />}
    >
      <CalendarPanel
        footer={
          <div className="bg-muted/50 flex justify-between border-t px-6 py-3 max-sm:hidden">
            <Skeleton className="h-9 w-32" />
            <Skeleton className="h-9 w-40" />
          </div>
        }
        isFlat
        toolbar={
          <div className="bg-muted/50 flex items-center justify-between border-b px-5 py-3 max-sm:border-t sm:px-6">
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-9 w-20" />
          </div>
        }
      >
        <div className="flex h-144 p-5 sm:h-full sm:p-6">
          <Skeleton className="flex-1" />
        </div>
      </CalendarPanel>
    </AvailabilitySheet>
  </div>
);
