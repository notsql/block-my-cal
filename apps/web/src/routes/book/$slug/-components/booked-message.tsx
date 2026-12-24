import { EventMode } from "@bmc/models/event";
import { MailCheckIcon } from "lucide-react";
import { useEffect, useRef } from "react";

import type { PublicEvent } from "@/components/booking/booking-types";
import { useFormat } from "@/components/use-format";
import type { Format } from "@/lib/format";

const plural = new Intl.PluralRules("en-GB");
const list = new Intl.ListFormat("en-GB", { type: "conjunction" });

const nextStep = (event: PublicEvent, { formatDateTime }: Format): string => {
  if (event.mode === EventMode.Bulk && event.bulkDeadline !== null) {
    return `Times are matched after choices close on ${formatDateTime(event.bulkDeadline, event.timeZone)}, and we email you your meeting then.`;
  }

  return "The organiser confirms your time, and we email you when they do.";
};

const recap = (timeCount: number, teamNames: string[]): string => {
  const times =
    plural.select(timeCount) === "one" ? "1 time" : `${timeCount} times`;

  // An event with no teams meets whichever host is free.
  if (teamNames.length === 0) {
    return `You picked ${times}.`;
  }

  return `You picked ${times} to meet ${list.format(teamNames)}.`;
};

export const BookedMessage = ({
  email,
  event,
  teamNames,
  timeCount,
}: {
  email: string;
  event: PublicEvent;
  teamNames: string[];
  timeCount: number;
}) => {
  const format = useFormat();
  const heading = useRef<HTMLHeadingElement>(null);

  // The form this replaces held focus; move it to the news, and say so in the tab.
  useEffect(() => {
    heading.current?.focus();
    document.title = "Booked · notcal";
  }, []);

  return (
    <div className="flex flex-col items-start gap-3">
      <MailCheckIcon aria-hidden="true" className="text-primary size-6" />
      <h2 className="text-lg font-semibold" ref={heading} tabIndex={-1}>
        Check your email
      </h2>
      <p className="text-foreground text-sm">{recap(timeCount, teamNames)}</p>
      <p className="text-muted-foreground max-w-prose text-sm text-pretty">
        We've sent a link to{" "}
        <strong className="text-foreground">{email}</strong>.{" "}
        {nextStep(event, format)} Use the link to change your times or cancel.
      </p>
    </div>
  );
};
