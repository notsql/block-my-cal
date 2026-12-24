import type { EventDetail } from "../../-components/event-detail";
import { AvailabilityEditor } from "./availability-editor";

export const AvailabilitySection = ({
  event,
  memberId,
}: {
  event: EventDetail;
  memberId: string;
}) => (
  <section
    aria-labelledby="availability-heading"
    // A phone starts the calendar right under the event bar.
    className="flex flex-col gap-6 max-sm:-mt-6"
  >
    <div className="flex flex-col gap-1 max-sm:sr-only">
      <h2 className="text-lg font-semibold" id="availability-heading">
        Availability
      </h2>
      <p className="text-muted-foreground text-sm">
        Drag across the grid to mark when you're free; drag from a filled cell
        to clear it. Times are in {event.timeZone}.
      </p>
    </div>
    <AvailabilityEditor
      event={event}
      label="Your availability"
      owner={{ memberId }}
    />
  </section>
);
