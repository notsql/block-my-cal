import { Tabs, TabsList, TabsTrigger } from "@bmc/ui/components/tabs";
import { Link, useMatchRoute } from "@tanstack/react-router";

// Each tab is a link, so every view has its own URL.
export const EventTabs = ({ eventId }: { eventId: string }) => {
  const matchRoute = useMatchRoute();
  const current = matchRoute({ to: "/events/$eventId/settings" })
    ? "settings"
    : "overview";

  return (
    <Tabs value={current}>
      <TabsList className="w-full justify-start border-b" variant="line">
        <TabsTrigger
          className="flex-none"
          nativeButton={false}
          render={<Link params={{ eventId }} to="/events/$eventId" />}
          value="overview"
        >
          Overview
        </TabsTrigger>
        <TabsTrigger
          className="flex-none"
          nativeButton={false}
          render={<Link params={{ eventId }} to="/events/$eventId/settings" />}
          value="settings"
        >
          Settings
        </TabsTrigger>
      </TabsList>
    </Tabs>
  );
};
