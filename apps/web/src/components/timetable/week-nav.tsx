import { Button } from "@bmc/ui/components/button";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";

import { WithTooltip } from "@/components/with-tooltip";

export const WeekNav = ({
  hasNext,
  hasPrevious,
  onNext,
  onPrevious,
}: {
  hasNext: boolean;
  hasPrevious: boolean;
  onNext: () => void;
  onPrevious: () => void;
}) => (
  <div className="flex items-center gap-1">
    <WithTooltip label="Previous days">
      <Button
        aria-label="Previous days"
        disabled={!hasPrevious}
        onClick={onPrevious}
        size="icon"
        variant="outline"
      >
        <ChevronLeftIcon />
      </Button>
    </WithTooltip>
    <WithTooltip label="Next days">
      <Button
        aria-label="Next days"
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
