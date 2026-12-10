import { Button } from "@bmc/ui/components/button";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";

import { WithTooltip } from "@/components/with-tooltip";
import { formatDayHeading } from "@/lib/format";

const shortDate = (isoDate: string): string =>
  formatDayHeading(isoDate).split(" ")[1] ?? isoDate;

export const WeekNav = ({
  days,
  hasNext,
  hasPrevious,
  onNext,
  onPrevious,
}: {
  days: string[];
  hasNext: boolean;
  hasPrevious: boolean;
  onNext: () => void;
  onPrevious: () => void;
}) => {
  const [first] = days;
  const last = days.at(-1);

  return (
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
      {first && last ? (
        <p className="ml-2 text-sm font-medium tabular-nums">
          {first === last
            ? shortDate(first)
            : `${shortDate(first)} – ${shortDate(last)}`}
        </p>
      ) : null}
    </div>
  );
};
