import { cn } from "@bmc/ui/lib/utils";

import { freeShade, SHADED_LEVELS } from "./free-shade";

// What the calendar's shades mean, lightest first.
export const AvailabilityKey = () => (
  <div className="text-muted-foreground flex items-center gap-2 text-xs">
    <span>Fewer free</span>
    <span aria-hidden="true" className="flex gap-0.5">
      {SHADED_LEVELS.map((level) => (
        <span
          className={cn("size-3 rounded-xs", freeShade(level))}
          key={level}
        />
      ))}
    </span>
    <span>Everyone free</span>
  </div>
);
