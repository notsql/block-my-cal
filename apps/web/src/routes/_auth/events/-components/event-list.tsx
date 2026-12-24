import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@bmc/ui/components/empty";
import { ItemGroup } from "@bmc/ui/components/item";

import { CreateEventButton } from "./create-event-button";
import { EVENT_LIST_CLASS } from "./event-list-classes";
import type { EventListItem } from "./event-list-item";
import { EventRow } from "./event-row";

export const EventList = ({ events }: { events: EventListItem[] }) => {
  if (events.length === 0) {
    return (
      <Empty className="bg-muted/40 rounded-xl border py-16">
        <EmptyHeader>
          <EmptyTitle>
            <h2 className="text-xl font-semibold tracking-tight">
              No events yet
            </h2>
          </EmptyTitle>
          <EmptyDescription className="text-base">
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
