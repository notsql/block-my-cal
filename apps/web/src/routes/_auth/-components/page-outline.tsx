import { useMatches } from "@tanstack/react-router";

import { AppHeader } from "@/components/app-header";
import { PageLoading } from "@/components/page-loading";
import { UserMenuOutline } from "@/components/user-menu-outline";
import { EventsOutline } from "../events/-components/events-outline";
import { EventOutline } from "../events/$eventId/-components/event-outline";
import { eventPageOutline } from "../events/$eventId/-components/event-page-outlines";

// The opened page's outline, header included. It is prebuilt and served for other addresses of
// the same page, so it depends on the route alone, never on its params or search.
export const PageOutline = () => {
  const routeId = useMatches({ select: (matches) => matches.at(-1)?.routeId });
  const eventPage =
    routeId === undefined ? undefined : eventPageOutline(routeId);

  if (eventPage !== undefined) {
    return <EventOutline {...eventPage} />;
  }

  return (
    <>
      <AppHeader>
        <UserMenuOutline />
      </AppHeader>
      {routeId === "/_auth/events/" ? <EventsOutline /> : <PageLoading />}
    </>
  );
};
