import { Skeleton } from "@bmc/ui/components/skeleton";

import { ListLoading } from "@/components/list-loading";

// Stands in for a guest's response, inside the card.
export const ResponseLoading = () => (
  <>
    <div className="flex flex-col gap-2 px-5 py-6 sm:px-8 md:pt-8">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-5 w-56" />
    </div>
    <div className="border-t px-5 py-6 sm:px-8">
      <ListLoading />
    </div>
  </>
);
