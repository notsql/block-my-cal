import { Tabs, TabsList, TabsTrigger } from "@bmc/ui/components/tabs";
import { Link, useMatchRoute } from "@tanstack/react-router";

import type { EventDetail } from "./event-detail";
import { EVENT_TABS } from "./event-tab-list";

// Each tab is a link, so every view has its own URL.
export const EventTabs = ({ event }: { event: EventDetail }) => {
  const matchRoute = useMatchRoute();
  const current =
    EVENT_TABS.find(
      (tab) =>
        tab.to !== "/events/$eventId" && matchRoute({ to: tab.to, fuzzy: true })
    )?.to ?? "/events/$eventId";

  return (
    <Tabs value={current}>
      <TabsList
        className="h-11 w-full justify-start overflow-x-auto md:h-14 md:w-auto"
        variant="line"
      >
        {EVENT_TABS.map((tab) => (
          <TabsTrigger
            className="flex-none"
            key={tab.to}
            nativeButton={false}
            render={<Link params={{ eventId: event.id }} to={tab.to} />}
            value={tab.to}
          >
            {tab.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
};
