import { MeetingFormat } from "@bmc/models/meeting";
import { GlobeIcon, MapPinIcon, VideoIcon } from "lucide-react";

import { IconLine } from "@/components/booking/icon-line";
import { useFormat } from "@/components/use-format";
import { zoneName } from "@/lib/zone-name";

import type { GuestMeeting } from "./guest-booking-types";

export const MeetingSummary = ({
  meeting,
  timeZone,
}: {
  meeting: GuestMeeting;
  timeZone: string;
}) => {
  const { formatMeetingTime } = useFormat();
  const isOnline = meeting.format === MeetingFormat.Online;

  return (
    <div className="flex flex-col gap-3">
      <p className="text-xl font-semibold tracking-tight text-balance tabular-nums">
        {formatMeetingTime(meeting.startsAt, meeting.endsAt, timeZone)}
      </p>
      <div className="flex flex-col gap-2">
        <IconLine icon={GlobeIcon}>{zoneName(timeZone)}</IconLine>
        <IconLine icon={isOnline ? VideoIcon : MapPinIcon}>
          {isOnline ? "Online" : (meeting.roomName ?? "In person")}
        </IconLine>
      </div>
    </div>
  );
};
