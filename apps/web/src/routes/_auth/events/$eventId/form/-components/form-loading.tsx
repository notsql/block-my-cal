import { Skeleton } from "@bmc/ui/components/skeleton";

import { PhoneBackdrop } from "./phone-backdrop";

export const FormLoading = () => (
  <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
    <PhoneBackdrop />
    <Skeleton className="h-12 w-2/3" />
    <Skeleton className="h-56 w-full" />
    <Skeleton className="h-40 w-full" />
  </div>
);
