import { Card } from "@bmc/ui/components/card";
import { cn } from "@bmc/ui/lib/utils";
import type { ReactNode } from "react";

// A calendar's panel: its toolbar and footer stay put while the hours scroll between them.
// It grows to fill the column it is in, and shows up to 12 hours at once.
// A phone has no panel; the page itself scrolls, toolbar and all.
export const CalendarPanel = ({
  children,
  className,
  footer,
  heading,
  isFlat = false,
  toolbar,
}: {
  children: ReactNode;
  // Rounds the corners a flat panel shares with its sheet, which clips nothing itself.
  className?: string;
  footer?: ReactNode;
  // The page's own title, above the toolbar.
  heading?: ReactNode;
  // Part of a sheet that holds it, under a hairline, rather than a card of its own.
  isFlat?: boolean;
  toolbar: ReactNode;
}) => (
  <Card
    className={cn(
      "gap-0 py-0 max-sm:contents sm:shrink-0 sm:grow sm:basis-80",
      isFlat && "rounded-none border-t shadow-none ring-0",
      className
    )}
  >
    {heading}
    <div className="max-sm:bg-card flex flex-col max-sm:-mx-5 sm:min-h-0 sm:flex-1">
      {toolbar}
      <div className="max-sm:grid-room-phone sm:grid-room-panel max-sm:contents sm:min-h-0 sm:flex-1 sm:scroll-pt-10 sm:overflow-y-auto">
        {children}
      </div>
    </div>
    {footer}
  </Card>
);
