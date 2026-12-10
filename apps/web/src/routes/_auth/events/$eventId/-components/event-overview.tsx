import { EventStatus } from "@bmc/models/event";

import { BookingLink } from "./booking-link";
import { DashboardSection } from "./dashboard-section";
import type { EventDetail } from "./event-detail";
import { SetupSection } from "./setup-section";

// Before opening: what to do next. After: how the event is going.
export const EventOverview = ({ event }: { event: EventDetail }) => (
  <div className="flex flex-col gap-8">
    <BookingLink event={event} />
    {event.status === EventStatus.Draft ? (
      <SetupSection eventId={event.id} />
    ) : (
      <DashboardSection eventId={event.id} />
    )}
  </div>
);
