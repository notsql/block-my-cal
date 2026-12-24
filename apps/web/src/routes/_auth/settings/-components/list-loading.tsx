import { Skeleton } from "@bmc/ui/components/skeleton";

export const ListLoading = () => (
  <div className="flex flex-col gap-3">
    <Skeleton className="h-14 w-full" />
    <Skeleton className="h-14 w-full" />
    <Skeleton className="h-14 w-full" />
  </div>
);
