import { cn } from "@bmc/ui/lib/utils";

import type { EventTab } from "./event-tab-list";
import { EVENT_TAB_LIST_CLASS, EVENT_TABS } from "./event-tab-list";

// The tabs' names, drawn as the tabs are but with nothing to press. Styled here, as the
// tabs' own component is more than the first load should carry.
export const EventTabsOutline = ({ current }: { current: EventTab }) => (
  <div
    className={cn(
      "inline-flex items-center gap-1 p-0.75",
      EVENT_TAB_LIST_CLASS
    )}
  >
    {EVENT_TABS.map((tab) => (
      <span
        className={cn(
          "text-foreground/60 relative inline-flex h-full flex-none items-center border border-transparent px-2 text-sm font-medium whitespace-nowrap",
          tab.to === current &&
            "text-foreground after:bg-foreground after:absolute after:inset-x-0 after:-bottom-1 after:h-0.5"
        )}
        key={tab.to}
      >
        {tab.label}
      </span>
    ))}
  </div>
);
