import type { EventDetail } from "../../-components/event-detail";
import { DetailsBlock } from "./details-block";
import { EventDeadline } from "./event-deadline";
import { EventName } from "./event-name";
import type { FormBlock } from "./form-blocks";
import { FormCard } from "./form-card";
import { LandingLine } from "./landing-line";
import { MessageBlock } from "./message-block";
import type { Builder } from "./use-form-builder";

// What guests see first on the booking page, edited in place.
export const FirstStepCard = ({
  block,
  builder,
  event,
}: {
  // The guest's details.
  block: FormBlock;
  builder: Builder;
  event: EventDetail;
}) => (
  <div className="relative">
    <FormCard>
      <EventName builder={builder} event={event} />
      <EventDeadline builder={builder} event={event} />
      {/* An older server does not send a message. */}
      <MessageBlock builder={builder} message={event.formMessage ?? ""} />
      <DetailsBlock block={block} builder={builder} />
    </FormCard>
    {/* Outside the card, which clips. */}
    {builder.drag.landsAfterBlock(block) ? (
      <LandingLine className="-bottom-3" />
    ) : null}
  </div>
);
