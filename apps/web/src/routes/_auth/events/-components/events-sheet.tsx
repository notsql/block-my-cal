import { useQuery } from "@tanstack/react-query";

import { SheetCard } from "@/components/sheet-card";
import { orpc } from "@/utils/orpc";

import { CreateEventButton } from "./create-event-button";
import { EventList } from "./event-list";
import { EventsFailed } from "./events-failed";
import { EventsLoading } from "./events-loading";

// One white sheet, as on an event's own pages: the title and what to add, then the events.
export const EventsSheet = () => {
  const {
    data: events,
    isError,
    refetch,
  } = useQuery(orpc.event.list.queryOptions());
  const retry = () => {
    refetch();
  };

  return (
    <SheetCard className="flex-1">
      <div className="flex min-h-21 items-center justify-between gap-4 px-5 py-6 sm:px-8">
        <h1 className="text-2xl font-semibold tracking-tight">My events</h1>
        {/* With no events, the button sits in the empty state instead. */}
        {events !== undefined && events.length > 0 ? (
          <CreateEventButton />
        ) : null}
      </div>
      {isError ? <EventsFailed onRetry={retry} /> : null}
      {events === undefined && !isError ? <EventsLoading /> : null}
      {events !== undefined && !isError ? <EventList events={events} /> : null}
    </SheetCard>
  );
};
