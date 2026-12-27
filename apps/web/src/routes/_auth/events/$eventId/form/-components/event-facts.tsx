import { cn } from "@bmc/ui/lib/utils";

import { EventFact, eventFacts } from "@/components/booking/event-fact";
import { FactLine } from "@/components/booking/fact-line";
import { FormatContext, GUEST_FORMAT } from "@/components/use-format";

import type { EventDetail } from "../../-components/event-detail";
import { EditButton } from "./edit-button";
import { factButtonId } from "./element-ids";
import { FactForm } from "./fact-form";
import { POINTED_TEXT } from "./pointed-piece";
import type { Builder } from "./use-form-builder";

const FACT_NAME: Record<EventFact, string> = {
  [EventFact.Dates]: "dates",
  [EventFact.Length]: "meeting length",
  [EventFact.Format]: "format",
  [EventFact.TimeZone]: "time zone",
  [EventFact.Deadline]: "deadline",
};

// The event's facts as guests see them, each of which opens to be edited.
export const EventFacts = ({
  builder,
  event,
}: {
  builder: Builder;
  event: EventDetail;
}) => (
  <ul aria-label="Event details" className="flex flex-col pt-1 pb-2">
    {eventFacts(event).map((fact) => {
      const editorId = factButtonId(fact);

      if (builder.openEditor === editorId) {
        return (
          <li className="bg-muted/50 px-5 py-4 sm:px-8 md:px-6" key={fact}>
            <FactForm builder={builder} event={event} fact={fact} />
          </li>
        );
      }

      return (
        <li className="relative px-5 py-2 sm:px-8 md:px-6" key={fact}>
          <EditButton
            builder={builder}
            editorId={editorId}
            name={FACT_NAME[fact]}
          />
          {/* Worded as guests see it, not in the format chosen for signed-in screens. */}
          <FormatContext value={GUEST_FORMAT}>
            <FactLine
              className={cn("pointer-events-none relative", POINTED_TEXT)}
              event={event}
              fact={fact}
            />
          </FormatContext>
        </li>
      );
    })}
  </ul>
);
