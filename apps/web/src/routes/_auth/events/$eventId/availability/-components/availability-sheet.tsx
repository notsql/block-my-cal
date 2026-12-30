import { Card } from "@bmc/ui/components/card";
import type { ReactNode } from "react";

// The page's one card: its title and tabs, over the calendar's flat panel. A phone has no
// card, only the tabs edge to edge above the calendar.
export const AvailabilitySheet = ({
  children,
  heading,
  tabs,
}: {
  children: ReactNode;
  heading: ReactNode;
  tabs: ReactNode;
}) => (
  <Card className="gap-0 py-0 max-sm:contents sm:shrink-0 sm:grow">
    {heading}
    <div className="max-sm:bg-card flex px-5 py-3 max-sm:-mx-5 sm:px-6 sm:pt-0 sm:pb-5">
      {tabs}
    </div>
    {children}
  </Card>
);
