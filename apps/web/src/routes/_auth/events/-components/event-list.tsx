import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@bmc/ui/components/empty";
import { ItemGroup } from "@bmc/ui/components/item";
import { CalendarDaysIcon } from "lucide-react";

import { CreateEventButton } from "./create-event-button";
import { EVENT_LIST_CLASS } from "./event-list-classes";
import type { EventListItem } from "./event-list-item";
import { EventRow } from "./event-row";

export const EventList = ({ events }: { events: EventListItem[] }) => {
  if (events.length === 0) {
    return (
      <Empty className="rounded-none border-t border-solid px-5 py-16">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <CalendarDaysIcon aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle>
            <h2>No events yet</h2>
          </EmptyTitle>
          <EmptyDescription>
            Create an event to get one link for your hosts and one for your
            guests. Invited to someone else's? Open the link in your invite
            email.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <CreateEventButton />
        </EmptyContent>
      </Empty>
    );
  }

  return (
    <ItemGroup className={EVENT_LIST_CLASS}>
      {events.map((event) => (
        <EventRow event={event} key={event.id} />
      ))}
    </ItemGroup>
  );
};
