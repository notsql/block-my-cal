import { cn } from "@bmc/ui/lib/utils";
import { CheckIcon } from "lucide-react";

import { DayState } from "./day-state";

// A dot where something is free, a tick where the guest picked, blank otherwise. The tick reaches
// out of the dot's box, so that a day is as tall with either.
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
      "flex size-2 items-center justify-center rounded-full",
      state === DayState.Free && "bg-primary",
      className
    )}
  >
    {state === DayState.Picked ? (
      <CheckIcon className="text-primary size-3 stroke-3" />
    ) : null}
  </span>
);
