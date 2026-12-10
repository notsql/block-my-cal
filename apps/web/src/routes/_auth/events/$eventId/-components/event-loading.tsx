import { Skeleton } from "@bmc/ui/components/skeleton";

export const EventLoading = () => (
  <div
    aria-busy="true"
    aria-label="Loading event"
    className="flex flex-col gap-4"
    role="status"
  >
    <Skeleton className="h-4 w-24" />
    <Skeleton className="h-10 w-2/3" />
    <Skeleton className="h-5 w-1/2" />
  </div>
);
