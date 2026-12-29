import { Skeleton } from "@bmc/ui/components/skeleton";

const ROWS = ["first", "second", "third", "fourth"];

// A list's outline: hairline rows across the whole sheet.
export const OutlineRows = () => (
  <div className="divide-y">
    {ROWS.map((row) => (
      <div className="flex flex-col gap-2 px-5 py-4 sm:px-8 lg:px-6" key={row}>
        <Skeleton className="h-4 w-2/5" />
        <Skeleton className="h-4 w-3/5" />
      </div>
    ))}
  </div>
);
