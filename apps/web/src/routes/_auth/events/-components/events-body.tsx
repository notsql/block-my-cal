import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from "@bmc/ui/components/alert";
import { Button } from "@bmc/ui/components/button";
import { Item, ItemContent, ItemGroup } from "@bmc/ui/components/item";
import { Skeleton } from "@bmc/ui/components/skeleton";
import { useQuery } from "@tanstack/react-query";

import { orpc } from "@/utils/orpc";

import { CreateEventButton } from "./create-event-button";
import { EventList } from "./event-list";
import { EVENT_LIST_CLASS, EVENT_ROW_CLASS } from "./event-list-classes";

const LOADING_ROWS = ["first", "second", "third"];

export const EventsBody = () => {
  const {
    data: events,
    isError,
    refetch,
  } = useQuery(orpc.event.list.queryOptions());
  const retry = () => {
    refetch();
  };

  if (isError) {
    return (
      <Alert>
        <AlertTitle>Your events didn't load</AlertTitle>
        <AlertDescription>
          Check your connection, then try again.
        </AlertDescription>
        <AlertAction>
          <Button onClick={retry} size="sm" variant="outline">
            Try again
          </Button>
        </AlertAction>
      </Alert>
    );
  }

  if (events === undefined) {
    return (
      <ItemGroup
        aria-busy="true"
        aria-label="Loading events"
        className={EVENT_LIST_CLASS}
      >
        {LOADING_ROWS.map((row) => (
          <Item
            className={EVENT_ROW_CLASS}
            key={row}
            role="listitem"
            variant="outline"
          >
            <ItemContent className="gap-2">
              <Skeleton className="h-5 w-2/5" />
              <Skeleton className="h-4 w-3/5" />
            </ItemContent>
          </Item>
        ))}
      </ItemGroup>
    );
  }

  return (
    <>
      {events.length > 0 && (
        <CreateEventButton className="absolute top-0 right-0" />
      )}
      <EventList events={events} />
    </>
  );
};
