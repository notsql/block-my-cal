import { EventMode } from "@bmc/models/event";
import { MailCheckIcon } from "lucide-react";
import type { PublicEvent } from "@/components/booking/booking-types";
import { formatDateTime } from "@/lib/format";

const nextStep = (event: PublicEvent): string => {
  if (event.mode === EventMode.Bulk && event.bulkDeadline !== null) {
    return `Times are matched after choices close on ${formatDateTime(event.bulkDeadline, event.timeZone)}, and we email you your meeting then.`;
  }

  return "The organiser confirms your time, and we email you when they do.";
};

export const BookedMessage = ({
  email,
  event,
}: {
  email: string;
  event: PublicEvent;
}) => (
  <div className="flex flex-col items-start gap-3">
    <MailCheckIcon aria-hidden="true" className="text-primary size-6" />
    <h2 className="text-lg font-semibold">Check your email</h2>
    <p className="text-muted-foreground text-sm">
      We've sent a link to <strong className="text-foreground">{email}</strong>.{" "}
      {nextStep(event)} Use the link to change your times or cancel.
    </p>
  </div>
);
