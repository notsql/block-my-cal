import { Card, CardContent, CardHeader } from "@bmc/ui/components/card";
import { Skeleton } from "@bmc/ui/components/skeleton";

// The booking card's outline while the event loads, so nothing jumps when it arrives.
export const BookingSkeleton = () => (
  <Card aria-busy="true" className="w-full max-w-2xl gap-6 py-8">
    <span className="sr-only">Loading the event…</span>
    <CardHeader className="gap-3 px-6 sm:px-8">
      <Skeleton className="h-8 w-3/4" />
      <Skeleton className="h-4 w-1/2" />
    </CardHeader>
    <CardContent className="flex flex-col gap-4 px-6 sm:px-8">
      <Skeleton className="h-5 w-48" />
      <div className="grid gap-3 sm:grid-cols-2">
        <Skeleton className="h-6 w-full" />
        <Skeleton className="h-6 w-full" />
      </div>
      <Skeleton className="mt-4 h-5 w-40" />
      <Skeleton className="h-24 w-full" />
    </CardContent>
  </Card>
);
