import { Skeleton } from "@bmc/ui/components/skeleton";

import { SheetCard } from "@/components/sheet-card";

// The form's outline: the first step's card, then a section's.
export const FormLoading = () => (
  <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
    <SheetCard>
      <div className="flex flex-col gap-4 px-5 py-5 sm:px-8 md:pt-8">
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-5 w-1/2" />
        <Skeleton className="h-24 w-full" />
      </div>
    </SheetCard>
    <SheetCard>
      <div className="flex flex-col gap-4 px-5 py-5 sm:px-8">
        <Skeleton className="h-7 w-2/5" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
      </div>
    </SheetCard>
  </div>
);
