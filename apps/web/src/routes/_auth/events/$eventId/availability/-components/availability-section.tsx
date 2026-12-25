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
    {/* The tab already names the page, so only screen readers need this. */}
    <div className="sr-only">
      <h2 id="availability-heading">Availability</h2>
      <p>
        Drag across the grid to mark when you're free; drag from a filled cell
        to clear it.
      </p>
    </div>
    <AvailabilityEditor
      event={event}
      label="Your availability"
      owner={{ memberId }}
    />
  </section>
);
