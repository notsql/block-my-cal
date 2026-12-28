import { MeetingFormat } from "@bmc/models/meeting";
import { Button } from "@bmc/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@bmc/ui/components/dropdown-menu";
import { CalendarPlusIcon, DownloadIcon } from "lucide-react";

import type { CalendarEntry } from "./calendar-links";
import {
  googleCalendarUrl,
  icsFile,
  outlookCalendarUrl,
} from "./calendar-links";
import type { GuestBooking } from "./guest-booking-types";

type Meeting = NonNullable<GuestBooking["meeting"]>;

const NOT_A_WORD = /[^a-z0-9]+/gu;
const EDGE_DASHES = /^-|-$/gu;

const entryFor = (eventName: string, meeting: Meeting): CalendarEntry => {
  const online = meeting.format === MeetingFormat.Online;

  return {
    title: eventName,
    startsAt: meeting.startsAt,
    endsAt: meeting.endsAt,
    location: online ? meeting.meetUrl : meeting.roomName,
    details: meeting.meetUrl
      ? `Join the meeting: ${meeting.meetUrl}`
      : "Arranged with notcal.",
  };
};

const fileNameFor = (eventName: string): string =>
  `${eventName.toLowerCase().replaceAll(NOT_A_WORD, "-").replaceAll(EDGE_DASHES, "")}.ics`;

export const AddToCalendar = ({
  eventName,
  meeting,
  publicSlug,
}: {
  eventName: string;
  meeting: Meeting;
  publicSlug: string;
}) => {
  const entry = entryFor(eventName, meeting);
  const ics = icsFile(entry, {
    uid: `${meeting.startsAt.getTime()}-${publicSlug}@notcal`,
    stampedAt: new Date(),
  });

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" />}>
        <CalendarPlusIcon aria-hidden="true" />
        Add to calendar
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuItem
          render={
            <a href={googleCalendarUrl(entry)} rel="noopener" target="_blank" />
          }
        >
          <img
            alt=""
            className="size-4 object-contain"
            height={16}
            src="/connectors/google-calendar.svg"
            width={16}
          />
          Google Calendar
        </DropdownMenuItem>
        <DropdownMenuItem
          render={
            <a
              href={outlookCalendarUrl(entry)}
              rel="noopener"
              target="_blank"
            />
          }
        >
          <img
            alt=""
            className="size-4 object-contain"
            height={16}
            src="/connectors/outlook-calendar.svg"
            width={16}
          />
          Outlook
        </DropdownMenuItem>
        <DropdownMenuItem
          render={
            <a
              download={fileNameFor(eventName)}
              href={`data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`}
            />
          }
        >
          <DownloadIcon aria-hidden="true" />
          Download .ics
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
