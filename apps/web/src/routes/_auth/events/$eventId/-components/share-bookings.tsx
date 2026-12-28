import { EventStatus } from "@bmc/models/event";
import { MemberRole } from "@bmc/models/event-member";
import { Button } from "@bmc/ui/components/button";

import { closingText } from "@/components/booking/closing-text";
import { useFormat } from "@/components/use-format";

import type { EventDetail } from "./event-detail";
import { ShareLine } from "./share-line";
import type { StatusAction } from "./use-status-action";

const STATUS_NOTE: Record<EventStatus, string> = {
  [EventStatus.Draft]: "Guests can't book until you open the event.",
  [EventStatus.Open]: "Guests can book now.",
  [EventStatus.Closed]: "No new bookings until you reopen.",
};

const DATE_PASSED =
  "The closing date has passed. Change it to take bookings again.";

// Whether the event takes bookings and, for organisers, until when.
export const ShareBookings = ({
  event,
  onChangeDate,
  status,
  takesFocus,
}: {
  event: EventDetail;
  onChangeDate: () => void;
  status: StatusAction;
  // As the closing date was just left.
  takesFocus: boolean;
}) => {
  const format = useFormat();
  const now = new Date();
  const isOrganiser = event.role === MemberRole.Organiser;
  const hasDate = event.bulkDeadline !== null;
  const hasPassed = event.bulkDeadline !== null && event.bulkDeadline <= now;
  const note =
    isOrganiser && status.isOpen && hasPassed
      ? DATE_PASSED
      : STATUS_NOTE[event.status];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-sm font-medium">Bookings</p>
          <p className="text-muted-foreground text-sm">{note}</p>
        </div>
        <Button
          className="shrink-0"
          disabled={status.pending}
          onClick={status.run}
          variant={status.isOpen ? "outline" : "default"}
        >
          {status.label}
        </Button>
      </div>
      {isOrganiser ? (
        <ShareLine
          action={hasDate ? "Change" : "Set"}
          name={hasDate ? "Change closing date" : "Set closing date"}
          onOpen={onChangeDate}
          takesFocus={takesFocus}
          text={closingText(event, now, format) ?? "No closing date"}
        />
      ) : null}
    </div>
  );
};
