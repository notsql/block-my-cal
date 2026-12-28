import type { EventDetail } from "../../-components/event-detail";
import { SheetCard } from "../../-components/sheet-card";
import { THANK_YOU_ID } from "./element-ids";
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
  <SheetCard>
    <MessageBlock
      addLabel="Add thank-you message"
      builder={builder}
      buttonClassName="md:rounded-xl"
      editorId={THANK_YOU_ID}
      label="Thank-you message"
      message={event.thankYouMessage}
      name="thank-you message"
    >
      <ThankYouForm builder={builder} event={event} />
    </MessageBlock>
  </SheetCard>
);
