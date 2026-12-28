import type { EventDetail } from "../../-components/event-detail";
import { SheetCard } from "../../-components/sheet-card";
import { DetailsBlock } from "./details-block";
import { MESSAGE_ID } from "./element-ids";
import { EventDeadline } from "./event-deadline";
import { EventName } from "./event-name";
import type { FormBlock } from "./form-blocks";
import { LandingLine } from "./landing-line";
import { MessageBlock } from "./message-block";
import { MessageForm } from "./message-form";
import { DESCRIPTION_PLACEHOLDER } from "./message-placeholders";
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
    <SheetCard>
      <EventName builder={builder} event={event} />
      <EventDeadline builder={builder} event={event} />
      <MessageBlock
        addLabel="Add event description"
        builder={builder}
        caption="Event description"
        editorId={MESSAGE_ID}
        label="Event description"
        message={event.formMessage}
        name="event description"
        placeholder={DESCRIPTION_PLACEHOLDER}
      >
        <MessageForm builder={builder} message={event.formMessage} />
      </MessageBlock>
      <DetailsBlock block={block} builder={builder} />
    </SheetCard>
    {/* Outside the card, which clips. */}
    {builder.drag.landsAfterBlock(block) ? (
      <LandingLine className="-bottom-3" />
    ) : null}
  </div>
);
