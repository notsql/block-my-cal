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
    className="flex flex-1 flex-col gap-6 max-sm:-mt-6"
  >
    <AvailabilityEditor
      event={event}
      heading={
        // A phone's calendar needs the room, and the tab already names the page.
        <div className="flex flex-col gap-1 px-6 pt-6 pb-5 max-sm:sr-only">
          <h2
            className="text-2xl font-semibold tracking-tight"
            id="availability-heading"
          >
            Availability
          </h2>
          <p className="text-muted-foreground">
            Drag across the grid to mark when you're free; drag from a filled
            cell to clear it.
          </p>
        </div>
      }
      label="Your availability"
      owner={{ memberId }}
    />
  </section>
);
