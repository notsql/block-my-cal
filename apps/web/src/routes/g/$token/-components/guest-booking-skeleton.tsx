import { CardContent, CardHeader } from "@bmc/ui/components/card";
import { Skeleton } from "@bmc/ui/components/skeleton";

import { GuestCard } from "@/components/booking/guest-card";

// A guest's page in outline while their booking loads: the event, the steps, the status and what
// they sent.
export const GuestBookingSkeleton = () => (
  <GuestCard busy>
    <span className="sr-only">Loading your booking…</span>
    <CardHeader className="px-4 sm:px-8">
      <Skeleton className="h-8 w-3/4" />
    </CardHeader>
    <CardContent className="flex flex-col gap-8 px-4 sm:px-8">
      <div className="grid grid-cols-3 gap-2">
        <Skeleton className="h-1" />
        <Skeleton className="h-1" />
        <Skeleton className="h-1" />
      </div>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-5 w-3/4" />
      </div>
      <div className="flex flex-col gap-4 border-t pt-4">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-5 w-1/2" />
      </div>
      <div className="flex flex-col gap-4 border-t pt-4">
        <Skeleton className="h-6 w-28" />
        <Skeleton className="h-5 w-2/3" />
      </div>
    </CardContent>
  </GuestCard>
);
