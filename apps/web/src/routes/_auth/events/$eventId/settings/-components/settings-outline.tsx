import { Skeleton } from "@bmc/ui/components/skeleton";

import { OutlineRows } from "@/components/outline-rows";
import { SheetCard } from "@/components/sheet-card";

// The Settings tab's outline: from md up a side nav beside a page, on one sheet; on a phone,
// the list of pages.
export const SettingsOutline = () => (
  <>
    <div className="bg-card -mx-5 -mt-6 border-b sm:-mx-8 md:hidden">
      <OutlineRows />
    </div>
    <SheetCard className="flex-1 max-md:hidden">
      <div className="grid flex-1 grid-cols-12">
        <div className="col-span-3 flex flex-col gap-1 border-r p-4">
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
        </div>
        <div className="col-span-9 flex flex-col">
          <div className="flex flex-col gap-2 px-8 pt-8 pb-6">
            <Skeleton className="h-8 w-40" />
            <Skeleton className="h-5 w-3/5" />
          </div>
          <div className="flex flex-col gap-6 border-t px-8 py-8">
            <Skeleton className="h-7 w-32" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
        </div>
      </div>
    </SheetCard>
  </>
);
