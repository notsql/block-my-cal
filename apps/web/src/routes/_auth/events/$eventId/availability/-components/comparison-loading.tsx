import { Skeleton } from "@bmc/ui/components/skeleton";

import type { ComparisonPerson } from "./comparison-person";

// The table's outline until everyone's times arrive: with some missing, its ticks would be wrong.
export const ComparisonLoading = ({
  people,
}: {
  people: ComparisonPerson[];
}) => (
  <div
    aria-busy="true"
    aria-label="Loading availability"
    className="h-phone-comparison overflow-hidden sm:h-full"
    role="status"
  >
    <div className="h-9 border-b" />
    <div className="bg-muted h-12 border-b" />
    {people.map(({ id }) => (
      <div
        className="border-b-grid-line flex h-10 items-center border-b"
        key={id}
      >
        <div className="w-28 shrink-0 pr-2 pl-5 sm:w-48 sm:pl-6">
          <Skeleton className="h-4 w-full" />
        </div>
        <div className="flex-1 px-3">
          <Skeleton className="h-7 w-full" />
        </div>
      </div>
    ))}
  </div>
);
