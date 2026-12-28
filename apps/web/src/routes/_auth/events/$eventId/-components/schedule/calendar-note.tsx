import { cn } from "@bmc/ui/lib/utils";

import { isLocalTimeZone } from "@/lib/is-local-time-zone";

import { ScheduleNote } from "./schedule-note";

// The time zone under the calendar, unless it is the viewer's own: the foot of the sheet from
// lg. On a phone it is the end of the white the hours sit on, which runs on down to the end of
// the page with or without it.
export const CalendarNote = ({
  hasPhoneBar,
  timeZone,
}: {
  // Whether the phone's bar follows, for the white to run on behind.
  hasPhoneBar: boolean;
  timeZone: string;
}) => (
  <div
    className={cn(
      "max-sm:bg-card max-sm:relative max-sm:-mx-5 max-sm:-mt-4.25 max-sm:border-t max-sm:px-5 max-sm:pt-4 lg:border-t lg:px-6 lg:py-4",
      // The margins take back the room the page leaves below, bar included.
      hasPhoneBar ? "max-sm:-mb-30 max-sm:pb-24" : "max-sm:-mb-10 max-sm:pb-4",
      isLocalTimeZone(timeZone) && "sm:hidden"
    )}
  >
    <ScheduleNote timeZone={timeZone} />
  </div>
);
