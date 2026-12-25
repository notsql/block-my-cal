import { Card } from "@bmc/ui/components/card";
import { cn } from "@bmc/ui/lib/utils";
import type { ReactNode } from "react";

// A calendar's panel: its toolbar and footer stay put while the hours scroll between them.
// A phone has no panel; the page itself scrolls, toolbar and all.
export const CalendarPanel = ({
  children,
  footer,
  toolbar,
  underHeading = false,
}: {
  children: ReactNode;
  footer?: ReactNode;
  toolbar: ReactNode;
  // The page has a heading of its own above, which leaves the panel less room.
  underHeading?: boolean;
}) => (
  <Card
    className={cn(
      "gap-0 py-0 max-sm:contents sm:min-h-96",
      underHeading ? "sm:max-h-panel-under-heading" : "sm:max-h-panel"
    )}
  >
    <div className="flex flex-col max-sm:-mx-5 sm:min-h-0">
      {toolbar}
      <div className="max-sm:contents sm:min-h-0 sm:scroll-pt-10 sm:overflow-y-auto">
        {children}
      </div>
    </div>
    {footer}
  </Card>
);
