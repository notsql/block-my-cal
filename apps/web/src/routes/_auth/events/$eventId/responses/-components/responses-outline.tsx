import { Card } from "@bmc/ui/components/card";
import { Skeleton } from "@bmc/ui/components/skeleton";

import { OutlineRows } from "@/components/outline-rows";

// The Responses tab's outline: a titled sheet from lg up, and narrower a band from edge to
// edge that the tab alone names.
export const ResponsesOutline = () => (
  <Card className="gap-0 py-0 max-lg:-mx-5 max-lg:rounded-none max-lg:border-y max-lg:shadow-none max-lg:ring-0 sm:max-lg:-mx-8 lg:flex-1">
    <h2 className="px-6 pt-6 pb-2 text-2xl font-semibold tracking-tight max-lg:sr-only">
      Responses
    </h2>
    <div className="px-5 pt-4 pb-1 sm:px-8 lg:px-6 lg:py-3">
      <Skeleton className="h-9 w-full sm:max-w-sm" />
    </div>
    <div className="flex justify-between px-5 py-2 sm:px-8 lg:hidden">
      <Skeleton className="h-9 w-20" />
      <Skeleton className="h-9 w-20" />
    </div>
    <div className="border-t lg:border-b">
      <OutlineRows />
    </div>
  </Card>
);
