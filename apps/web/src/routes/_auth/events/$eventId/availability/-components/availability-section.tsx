import type { EventDetail } from "../../-components/event-detail";
import { AvailabilityEditor } from "./availability-editor";
import { AvailabilityHeading } from "./availability-heading";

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
      heading={<AvailabilityHeading id="availability-heading" />}
      label="Your availability"
      owner={{ memberId }}
    />
  </section>
);
