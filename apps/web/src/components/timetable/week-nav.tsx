import { Button } from "@bmc/ui/components/button";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";

import { WithTooltip } from "@/components/with-tooltip";

export const WeekNav = ({
  hasNext,
  hasPrevious,
  isDaily = false,
  onNext,
  onPrevious,
}: {
  hasNext: boolean;
  hasPrevious: boolean;
  // Moves by one day, rather than by several.
  isDaily?: boolean;
  onNext: () => void;
  onPrevious: () => void;
}) => (
  <div className="flex items-center gap-1">
    <WithTooltip label={isDaily ? "Previous day" : "Previous days"}>
      <Button
        aria-label={isDaily ? "Previous day" : "Previous days"}
        disabled={!hasPrevious}
        onClick={onPrevious}
        size="icon"
        variant="outline"
      >
        <ChevronLeftIcon />
      </Button>
    </WithTooltip>
    <WithTooltip label={isDaily ? "Next day" : "Next days"}>
      <Button
        aria-label={isDaily ? "Next day" : "Next days"}
        disabled={!hasNext}
        onClick={onNext}
        size="icon"
        variant="outline"
      >
        <ChevronRightIcon />
      </Button>
    </WithTooltip>
  </div>
);
