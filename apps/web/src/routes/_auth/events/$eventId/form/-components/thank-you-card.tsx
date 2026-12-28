import type { EventDetail } from "../../-components/event-detail";
import { SheetCard } from "../../-components/sheet-card";
import { THANK_YOU_ID } from "./element-ids";
import { MessageBlock } from "./message-block";
import { THANK_YOU_PLACEHOLDER } from "./message-placeholders";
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
    <div className="md:pt-2">
      <h3 className="px-5 pt-4 pb-2 text-lg font-semibold sm:px-8">
        Thank-you message
      </h3>
      <p className="text-muted-foreground px-5 sm:px-8">
        Guests see this once they have booked.
      </p>
    </div>
    <MessageBlock
      addLabel="Add thank-you message"
      builder={builder}
      buttonClassName="md:rounded-b-xl"
      editorId={THANK_YOU_ID}
      label="Thank-you message"
      message={event.thankYouMessage}
      name="thank-you message"
      placeholder={THANK_YOU_PLACEHOLDER}
    >
      <ThankYouForm builder={builder} event={event} />
    </MessageBlock>
  </SheetCard>
);
