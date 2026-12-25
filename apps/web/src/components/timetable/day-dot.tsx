import { cn } from "@bmc/ui/lib/utils";

import { DayState } from "./day-state";

// A ring where something is free, filled where the guest picked, blank otherwise.
export const DayDot = ({
  className,
  state,
}: {
  className?: string;
  state: DayState;
}) => (
  <span
    aria-hidden="true"
    className={cn(
      "size-2 rounded-full",
      state === DayState.Free && "border-primary/60 border",
      state === DayState.Picked && "bg-primary",
      className
    )}
  />
);
