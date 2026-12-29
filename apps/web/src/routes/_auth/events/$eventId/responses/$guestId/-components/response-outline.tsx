import { Skeleton } from "@bmc/ui/components/skeleton";

import { SheetCard } from "@/components/sheet-card";

import { ResponseLoading } from "./response-loading";

// The whole of a guest's page: the way back over their response.
export const ResponseOutline = () => (
  <div className="mx-auto w-full max-w-2xl">
    <SheetCard>
      <div className="border-b px-5 py-2 sm:px-8">
        <Skeleton className="h-8 w-24" />
      </div>
      <ResponseLoading />
    </SheetCard>
  </div>
);
