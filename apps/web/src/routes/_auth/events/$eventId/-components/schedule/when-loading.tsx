import { Skeleton } from "@bmc/ui/components/skeleton";

// Roughly the calendar's height, so the picker barely moves when the days arrive.
export const WhenLoading = () => (
  <div aria-busy="true" className="flex flex-col gap-4 p-3" role="status">
    <span className="sr-only">Finding free times…</span>
    <Skeleton className="mx-auto h-7 w-32" />
    <Skeleton className="h-56 w-full" />
  </div>
);
