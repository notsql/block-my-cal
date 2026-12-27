import { CardContent, CardHeader } from "@bmc/ui/components/card";
import { Skeleton } from "@bmc/ui/components/skeleton";

import { GuestCard } from "./guest-card";

// The booking card's outline while the event loads, so nothing jumps when it arrives.
export const BookingSkeleton = () => (
  <GuestCard busy>
    <span className="sr-only">Loading the event…</span>
    <CardHeader className="px-4 sm:px-8">
      <Skeleton className="h-8 w-3/4" />
    </CardHeader>
    <CardContent className="flex flex-col gap-4 px-4 sm:px-8">
      <Skeleton className="h-6 w-40" />
      <Skeleton className="h-5 w-3/4" />
      <Skeleton className="h-24 w-full" />
    </CardContent>
  </GuestCard>
);
