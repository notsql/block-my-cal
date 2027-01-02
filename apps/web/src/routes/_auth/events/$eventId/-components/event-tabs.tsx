import { Tabs, TabsList, TabsTrigger } from "@bmc/ui/components/tabs";
import { Link, useMatchRoute } from "@tanstack/react-router";

import { useWideSettings } from "../settings/-components/use-wide-settings";
import { AvailabilityUnsetLabel } from "./availability-unset-label";
import type { EventDetail } from "./event-detail";
import { EVENT_TAB_LIST_CLASS, EVENT_TABS } from "./event-tab-list";
import { useAvailabilityUnset } from "./use-availability-unset";

// Each tab is a link, so every view has its own URL.
export const EventTabs = ({
  event,
  userId,
}: {
  event: EventDetail;
  userId: string;
}) => {
  const isUnset = useAvailabilityUnset(event, userId);
  const wide = useWideSettings();
  const matchRoute = useMatchRoute();
  const current =
    EVENT_TABS.find((tab) => matchRoute({ to: tab.to, fuzzy: true }))?.to ??
    "/events/$eventId/form";

  return (
    <Tabs value={current}>
      <TabsList className={EVENT_TAB_LIST_CLASS} variant="line">
        {EVENT_TABS.map((tab) => (
          <TabsTrigger
            className="data-active:after:view-transition-tab-line flex-none"
            key={tab.to}
            nativeButton={false}
            render={
              <Link
                params={{ eventId: event.id }}
                // A phone slides the next page in, which flashes if it is still loading.
                preload={wide ? "intent" : "render"}
                to={tab.to}
              />
            }
            value={tab.to}
          >
            {isUnset && tab.to === "/events/$eventId/availability" ? (
              <AvailabilityUnsetLabel label={tab.label} />
            ) : (
              tab.label
            )}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
};
