import { cn } from "@bmc/ui/lib/utils";

// A marked block's times, over its first cell. Longer times wrap onto the block's next
// cell when it has one. Sits above a focused cell, but under the pinned headings.
export const BlockTime = ({
  oneCell,
  time,
}: {
  oneCell: boolean;
  time: string;
}) => (
  // Anchored here, not to the table cell: a positioned cell paints over its own lines.
  <span
    aria-hidden="true"
    className="animate-in fade-in-0 pointer-events-none relative z-15 block duration-200"
  >
    <span
      className={cn(
        "text-primary-foreground absolute inset-x-0 top-0 px-0.5 text-left text-xs font-medium tabular-nums",
        oneCell ? "truncate pt-0.5" : "pt-1"
      )}
    >
      {time}
    </span>
  </span>
);
