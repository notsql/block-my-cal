import { MeetingFormat } from "@bmc/models/meeting";
import { CalendarIcon, MapPinIcon, VideoIcon } from "lucide-react";

import { useFormat } from "@/components/use-format";

import type { GuestBooking } from "./guest-booking-types";

type Meeting = NonNullable<GuestBooking["meeting"]>;

export const MeetingSummary = ({
  meeting,
  timeZone,
}: {
  meeting: Meeting;
  timeZone: string;
}) => {
  const { formatMeetingTime } = useFormat();
  const isOnline = meeting.format === MeetingFormat.Online;
  const PlaceIcon = isOnline ? VideoIcon : MapPinIcon;

  return (
    <div className="flex flex-col gap-2 rounded-xl border px-4 py-4 text-sm">
      <p className="flex items-center gap-2">
        <CalendarIcon aria-hidden="true" className="size-4 shrink-0" />
        <span className="font-medium tabular-nums">
          {formatMeetingTime(meeting.startsAt, meeting.endsAt, timeZone)}
        </span>
        <span className="text-muted-foreground">{timeZone}</span>
      </p>
      <p className="flex items-center gap-2">
        <PlaceIcon aria-hidden="true" className="size-4 shrink-0" />
        <span>{isOnline ? "Online" : (meeting.roomName ?? "In person")}</span>
      </p>
    </div>
  );
};
