import { EventStatus } from "@bmc/models/event";

import { BookingLink } from "./booking-link";
import { DashboardSection } from "./dashboard-section";
import type { EventDetail } from "./event-detail";
import { EventSummary } from "./event-summary";
import { SetupSection } from "./setup-section";

// Before opening: what to do next, then the link to share. After: how the event is going.
export const EventOverview = ({ event }: { event: EventDetail }) => {
  if (event.status === EventStatus.Draft) {
    return (
      <div className="flex flex-col gap-8">
        <EventSummary event={event} />
        <SetupSection eventId={event.id} />
        <BookingLink event={event} />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <EventSummary event={event} />
      <BookingLink event={event} />
      <DashboardSection eventId={event.id} />
    </div>
  );
};
