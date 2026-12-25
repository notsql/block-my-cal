import { Button } from "@bmc/ui/components/button";

import type { Range } from "./ranges";
import { isCovered, toggleRanges } from "./ranges";
import { TimeLabel } from "./time-label";

// A row's time label. Given times on offer, it is a button filling the row that picks them
// on every day shown, or clears them.
export const RowHeading = ({
  blocks,
  offered,
  onChange,
  shown,
  time,
}: {
  blocks: Range[];
  offered: Range[];
  onChange: (blocks: Range[]) => void;
  // Short cells label the hours only.
  shown: boolean;
  time: string;
}) => {
  if (offered.length === 0) {
    return <TimeLabel shown={shown} time={time} />;
  }

  const allPicked = offered.every((range) => isCovered(blocks, range));

  const toggleRow = () => {
    onChange(toggleRanges(blocks, offered));
  };

  return (
    <Button
      aria-label={`${time}, ${allPicked ? "clear" : "pick"} every day`}
      className="flex h-6 w-full items-start justify-end rounded-sm border-0 px-0 pr-1 text-xs font-normal tabular-nums focus-visible:ring-inset pointer-coarse:h-9"
      onClick={toggleRow}
      size="sm"
      variant="ghost"
    >
      {shown ? <span className="relative -top-2">{time}</span> : null}
    </Button>
  );
};
