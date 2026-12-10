import { Tabs, TabsList, TabsTrigger } from "@bmc/ui/components/tabs";
import { Link, useMatchRoute } from "@tanstack/react-router";

import { EVENT_TABS } from "./event-tab-list";

// Each tab is a link, so every view has its own URL.
export const EventTabs = ({ eventId }: { eventId: string }) => {
  const matchRoute = useMatchRoute();
  const current =
    EVENT_TABS.find(
      (tab) => tab.to !== "/events/$eventId" && matchRoute({ to: tab.to })
    )?.to ?? "/events/$eventId";

  return (
    <Tabs value={current}>
      <TabsList className="w-full justify-center" variant="line">
        {EVENT_TABS.map((tab) => (
          <TabsTrigger
            className="flex-none"
            key={tab.to}
            nativeButton={false}
            render={<Link params={{ eventId }} to={tab.to} />}
            value={tab.to}
          >
            {tab.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
};
