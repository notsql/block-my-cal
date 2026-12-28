import { Skeleton } from "@bmc/ui/components/skeleton";

const ROWS = ["first", "second", "third"];

// The import preview's outline while the form is read.
export const ReadingForm = () => (
  <div aria-busy="true" className="flex flex-col gap-6" role="status">
    <span className="sr-only">Reading the form…</span>
    <div className="flex flex-col gap-2">
      <Skeleton className="h-5 w-1/2" />
      <Skeleton className="h-4 w-full" />
    </div>
    <div className="divide-y rounded-xl border">
      {ROWS.map((row) => (
        <div className="flex gap-3 px-5 py-4" key={row}>
          <Skeleton className="size-4" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-3/5" />
            <Skeleton className="h-4 w-2/5" />
          </div>
        </div>
      ))}
    </div>
  </div>
);
