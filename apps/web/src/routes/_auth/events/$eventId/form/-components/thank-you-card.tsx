import type { EventDetail } from "../../-components/event-detail";
import { THANK_YOU_ID } from "./element-ids";
import { FormCard } from "./form-card";
import { MessageBlock } from "./message-block";
import { ThankYouForm } from "./thank-you-form";
import type { Builder } from "./use-form-builder";

// What guests read once they have booked, after the last step.
export const ThankYouCard = ({
  builder,
  event,
}: {
  builder: Builder;
  event: EventDetail;
}) => (
  <FormCard>
    <MessageBlock
      addLabel="Add thank-you message"
      builder={builder}
      buttonClassName="md:rounded-xl"
      editorId={THANK_YOU_ID}
      label="Thank-you message"
      // An older server does not send a message.
      message={event.thankYouMessage ?? ""}
      name="thank-you message"
    >
      <ThankYouForm builder={builder} event={event} />
    </MessageBlock>
  </FormCard>
);
