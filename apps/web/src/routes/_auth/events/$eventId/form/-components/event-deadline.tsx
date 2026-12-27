import { cn } from "@bmc/ui/lib/utils";
import { HourglassIcon } from "lucide-react";

import { IconLine } from "@/components/booking/icon-line";
import { useFormat } from "@/components/use-format";

import type { EventDetail } from "../../-components/event-detail";
import { DeadlineForm } from "./deadline-form";
import { EditButton } from "./edit-button";
import { DEADLINE_ID } from "./element-ids";
import { POINTED_TEXT } from "./pointed-piece";
import type { Builder } from "./use-form-builder";

// When choices close, for an event that has a deadline, which opens to be edited.
export const EventDeadline = ({
  builder,
  event,
}: {
  builder: Builder;
  event: EventDetail;
}) => {
  const { formatDateTime } = useFormat();
  const { bulkDeadline, timeZone } = event;

  if (bulkDeadline === null) {
    return null;
  }

  return (
    <ul aria-label="Event details" className="flex flex-col pt-1 pb-2">
      {builder.openEditor === DEADLINE_ID ? (
        <li className="bg-muted/50 px-5 py-4 sm:px-8 md:px-6">
          <DeadlineForm builder={builder} event={event} />
        </li>
      ) : (
        <li className="relative px-5 py-2 sm:px-8 md:px-6">
          <EditButton
            builder={builder}
            editorId={DEADLINE_ID}
            name="deadline"
          />
          <IconLine
            className={cn("pointer-events-none relative", POINTED_TEXT)}
            icon={HourglassIcon}
          >
            {`Choices close ${formatDateTime(bulkDeadline, timeZone)}`}
          </IconLine>
        </li>
      )}
    </ul>
  );
};
