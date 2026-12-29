import { useQuery } from "@tanstack/react-query";

import { orpc } from "@/utils/orpc";

import { CreateEventButton } from "./create-event-button";
import { EventList } from "./event-list";
import { EventsFailed } from "./events-failed";
import { EventsFrame } from "./events-frame";
import { EventsLoading } from "./events-loading";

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
    <EventsFrame
      // With no events, the button sits in the empty state instead.
      action={
        events !== undefined && events.length > 0 ? <CreateEventButton /> : null
      }
    >
      {isError ? <EventsFailed onRetry={retry} /> : null}
      {events === undefined && !isError ? <EventsLoading /> : null}
      {events !== undefined && !isError ? <EventList events={events} /> : null}
    </EventsFrame>
  );
};
