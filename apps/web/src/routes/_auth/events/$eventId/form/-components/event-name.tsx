import { cn } from "@bmc/ui/lib/utils";

import type { EventDetail } from "../../-components/event-detail";
import { EditButton } from "./edit-button";
import { EVENT_NAME_ID } from "./element-ids";
import { NameForm } from "./name-form";
import { POINTED_TEXT } from "./pointed-piece";
import type { Builder } from "./use-form-builder";

// The event's name, drawn like the booking page's title, which opens to be edited.
export const EventName = ({
  builder,
  event,
}: {
  builder: Builder;
  event: EventDetail;
}) => {
  if (builder.openEditor === EVENT_NAME_ID) {
    return (
      <div className="bg-muted/50 px-5 py-4 sm:px-8 md:px-6">
        <NameForm builder={builder} event={event} />
      </div>
    );
  }

  return (
    <div className="relative px-5 pt-5 pb-1 sm:px-8 md:px-6">
      {/* The top of the card, so it is as round. */}
      <EditButton
        builder={builder}
        className="md:rounded-t-xl"
        editorId={EVENT_NAME_ID}
        name="event name"
      />
      <h3
        className={cn(
          "pointer-events-none relative text-2xl font-semibold tracking-tight text-balance wrap-break-word",
          POINTED_TEXT
        )}
        data-piece
      >
        {event.name}
      </h3>
    </div>
  );
};
