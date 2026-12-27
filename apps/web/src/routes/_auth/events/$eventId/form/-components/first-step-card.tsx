import type { EventDetail } from "../../-components/event-detail";
import { DetailsBlock } from "./details-block";
import { MESSAGE_ID } from "./element-ids";
import { EventDeadline } from "./event-deadline";
import { EventName } from "./event-name";
import type { FormBlock } from "./form-blocks";
import { FormCard } from "./form-card";
import { LandingLine } from "./landing-line";
import { MessageBlock } from "./message-block";
import { MessageForm } from "./message-form";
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
}) => {
  // An older server does not send a message.
  const message = event.formMessage ?? "";

  return (
    <div className="relative">
      <FormCard>
        <EventName builder={builder} event={event} />
        <EventDeadline builder={builder} event={event} />
        <MessageBlock
          addLabel="Add a message"
          builder={builder}
          className="border-y"
          editorId={MESSAGE_ID}
          label="Message"
          message={message}
          name="message"
        >
          <MessageForm builder={builder} message={message} />
        </MessageBlock>
        <DetailsBlock block={block} builder={builder} />
      </FormCard>
      {/* Outside the card, which clips. */}
      {builder.drag.landsAfterBlock(block) ? (
        <LandingLine className="-bottom-3" />
      ) : null}
    </div>
  );
};
