import { Skeleton } from "@bmc/ui/components/skeleton";
import { cn } from "@bmc/ui/lib/utils";

import { DAYS_ON_SCREEN } from "@/components/timetable/grid-columns";

// The timetable's outline until the saved time arrives, so none can be marked over it unseen.
export const AvailabilityLoading = ({ days }: { days: string[] }) => (
  <div
    aria-busy="true"
    aria-label="Loading availability"
    className="flex h-144 pl-10 sm:h-full"
    role="status"
  >
    {days.map((day, index) => (
      <div
        className={cn(
          "border-l-grid-line flex flex-1 flex-col border-l",
          index >= DAYS_ON_SCREEN && "max-sm:hidden"
        )}
        key={day}
      >
        <div className="flex h-10 shrink-0 items-center justify-center border-b">
          <Skeleton className="h-4 w-12" />
        </div>
        <div className="flex flex-1 p-1">
          <Skeleton className="flex-1" />
        </div>
      </div>
    ))}
  </div>
);
