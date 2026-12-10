import { Tabs, TabsList, TabsTrigger } from "@bmc/ui/components/tabs";
import { Link, useMatchRoute } from "@tanstack/react-router";

import type { EventDetail } from "./event-detail";
import { visibleTabs } from "./event-tab-list";

// Each tab is a link, so every view has its own URL.
export const EventTabs = ({ event }: { event: EventDetail }) => {
  const matchRoute = useMatchRoute();
  const tabs = visibleTabs(event);
  const current =
    tabs.find(
      (tab) =>
        tab.to !== "/events/$eventId" && matchRoute({ to: tab.to, fuzzy: true })
    )?.to ?? "/events/$eventId";

  return (
    <Tabs value={current}>
      <TabsList
        className="w-full justify-start overflow-x-auto sm:justify-center"
        variant="line"
      >
        {tabs.map((tab) => (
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
