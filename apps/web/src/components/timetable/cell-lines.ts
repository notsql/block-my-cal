import { cn } from "@bmc/ui/lib/utils";

export interface CellLines {
  lastCol: boolean;
  lastRow: boolean;
  onHour: boolean;
  // On a phone, a sideways swipe scrolls the days, which come to rest on these cells.
  pansSideways: boolean;
}

// The day and hour lines a calendar's cell draws around itself.
export const cellLinesClass = ({
  lastCol,
  lastRow,
  onHour,
  pansSideways,
}: CellLines): string =>
  cn(
    "border-l-grid-line border-t border-l",
    onHour ? "border-t-border" : "border-t-grid-line",
    // From sm up the box around the grid draws its outer edges.
    lastCol && "max-sm:border-r-grid-line max-sm:border-r",
    lastRow && "max-sm:border-b",
    // The last day has no room to its right, so it never comes to rest on the left.
    pansSideways && !lastCol && "max-sm:snap-start"
  );
