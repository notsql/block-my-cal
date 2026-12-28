import { Skeleton } from "@bmc/ui/components/skeleton";

// Any page's outline while its route loads, for routes without one of their own.
export const PageLoading = () => (
  <div
    aria-busy="true"
    aria-label="Loading page"
    className="mx-auto flex w-full max-w-4xl flex-col gap-4 px-5 py-6 sm:px-8"
    role="status"
  >
    <Skeleton className="h-8 w-48" />
    <Skeleton className="h-5 w-3/5" />
    <Skeleton className="h-64 w-full" />
  </div>
);
