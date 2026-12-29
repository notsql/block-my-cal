import { Skeleton } from "@bmc/ui/components/skeleton";

import { EventBarFrame } from "./event-bar-frame";
import type { EventTab } from "./event-tab-list";
import { EventTabsOutline } from "./event-tabs-outline";
import { EventsLink } from "./events-link";

export const EventBarOutline = ({ current }: { current: EventTab }) => (
  <EventBarFrame
    actions={
      <>
        <Skeleton className="size-9" />
        <Skeleton className="h-9 w-20 max-sm:w-9" />
        <Skeleton className="h-9 w-28 max-sm:w-9" />
      </>
    }
    back={<EventsLink />}
    name={<Skeleton className="h-6 w-40" />}
    tabs={<EventTabsOutline current={current} />}
  />
);
