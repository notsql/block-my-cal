import { Skeleton } from "@bmc/ui/components/skeleton";

export const FormLoading = () => (
  <div className="flex flex-col gap-6">
    <Skeleton className="h-12 w-2/3" />
    <Skeleton className="h-56 w-full" />
    <Skeleton className="h-40 w-full" />
  </div>
);
