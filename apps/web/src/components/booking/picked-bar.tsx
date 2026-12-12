import { Button } from "@bmc/ui/components/button";
import type { ReactNode } from "react";

import { groupSlotsByDay } from "./slot-days";

const plural = new Intl.PluralRules("en-GB");

const counted = (count: number, word: string): string =>
  `${count} ${word}${plural.select(count) === "one" ? "" : "s"}`;

// "3 times on 2 days": short enough to share a phone-width row with the buttons.
// Says what is still missing first, so the button never hides why it can't go yet.
const pickedSummary = (
  times: number,
  days: number,
  hint: string | undefined
): string => {
  if (times === 0) {
    return "Pick at least one time";
  }

  return hint ?? `${counted(times, "time")} on ${counted(days, "day")}`;
};

// Pinned to the bottom of the screen, so the count and the button never scroll away.
// It closes the card it ends, so the card must let it overflow.
export const PickedBar = ({
  children,
  chosen,
  hint,
  onClear,
  timeZone,
}: {
  children: ReactNode;
  chosen: Date[];
  // What else is needed once there are times.
  hint?: string;
  onClear: () => void;
  timeZone: string;
}) => (
  <div className="bg-card sticky bottom-0 -mx-6 -mt-4 -mb-8 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-b-xl border-t px-6 py-3 sm:-mx-8 sm:gap-4 sm:px-8 sm:py-5">
    <div className="flex items-center gap-2">
      <p
        aria-live="polite"
        className="text-muted-foreground text-sm tabular-nums"
      >
        {pickedSummary(
          chosen.length,
          groupSlotsByDay(chosen, timeZone).length,
          hint
        )}
      </p>
      {chosen.length === 0 ? null : (
        <Button
          aria-label="Clear all times"
          onClick={onClear}
          size="sm"
          type="button"
          variant="ghost"
        >
          Clear all
        </Button>
      )}
    </div>
    <div className="flex flex-wrap justify-end gap-3">{children}</div>
  </div>
);
