import { EventBarOutline } from "./event-bar-outline";
import { EventPage } from "./event-page";
import type { EventPageOutline } from "./event-page-outlines";

// An event's page until there is an event to show.
export const EventOutline = ({ Body, tab }: EventPageOutline) => (
  <EventPage bar={<EventBarOutline current={tab} />}>
    <div
      aria-busy="true"
      aria-label="Loading event"
      className="flex flex-1 flex-col"
      role="status"
    >
      <Body />
    </div>
  </EventPage>
);
