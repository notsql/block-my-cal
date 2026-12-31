import { Skeleton } from "@bmc/ui/components/skeleton";

import { AvailabilityView } from "./availability-view";

const INSTRUCTION = {
  [AvailabilityView.Members]: "Compare when everyone is free.",
  [AvailabilityView.Own]:
    "Drag across the grid to mark when you're free; drag from a filled cell to clear it.",
};

// A phone's calendar needs the room, and the tab already names the page.
export const AvailabilityHeading = ({
  id,
  view,
}: {
  id?: string;
  // Left out while the page is loading, when the instruction is only outlined.
  view?: AvailabilityView;
}) => (
  <div className="flex flex-col gap-1 px-6 pt-6 pb-5 max-sm:sr-only">
    <h2 className="text-2xl font-semibold tracking-tight" id={id}>
      Availability
    </h2>
    {view === undefined ? (
      <Skeleton className="h-5 w-64" />
    ) : (
      <p className="text-muted-foreground">{INSTRUCTION[view]}</p>
    )}
  </div>
);
