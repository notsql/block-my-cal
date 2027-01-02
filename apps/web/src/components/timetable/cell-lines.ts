import { cn } from "@bmc/ui/lib/utils";

export interface CellLines {
  // Its top line falls between two hours, and a phone draws the hours only.
  betweenHours: boolean;
  lastCol: boolean;
  onHour: boolean;
  // On a phone, the days scroll sideways and come to rest on these cells.
  pansSideways: boolean;
}

// The day and hour lines a calendar's cell draws around itself.
export const cellLinesClass = ({
  betweenHours,
  lastCol,
  onHour,
  pansSideways,
}: CellLines): string =>
  cn(
    "border-l-grid-line border-t border-l",
    onHour ? "border-t-border" : "border-t-grid-line",
    betweenHours && "max-sm:border-t-transparent",
    // From sm up the box around the grid draws its outer edges.
    lastCol && "max-sm:border-r-grid-line max-sm:border-r",
    // The last day has no room to its right, so it never comes to rest on the left.
    pansSideways && !lastCol && "max-sm:snap-start"
  );
