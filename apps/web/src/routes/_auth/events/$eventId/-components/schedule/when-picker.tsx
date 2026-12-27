import { Label } from "@bmc/ui/components/label";
import { Spinner } from "@bmc/ui/components/spinner";
import { Switch } from "@bmc/ui/components/switch";
import { cn } from "@bmc/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { useId, useState } from "react";

import { DateCalendar } from "@/components/date-calendar";
import { useWideTimetable } from "@/components/timetable/use-wide-timetable";
import { useFormat } from "@/components/use-format";
import { fromIsoDate, toIsoDate } from "@/lib/iso-date";
import {
  fromZonedClockTime,
  minutesOfDay,
  toZonedClockTime,
} from "@/lib/zoned-clock-time";
import { orpc } from "@/utils/orpc";
import { lastDay } from "../event-days";
import type { EventDetail } from "../event-detail";
import { DayTimes } from "./day-times";
import { GuestDayButton } from "./guest-day-button";
import type { Meeting } from "./meeting-types";
import { PhoneDayButton } from "./phone-day-button";
import { byDay } from "./start-times";
import { WhenStep } from "./when-step";

const WIDE_CALENDAR = { DayButton: GuestDayButton };
const PHONE_CALENDAR = { DayButton: PhoneDayButton };

// The day last chosen, or the arrows when every day is greyed out.
const CALENDAR_FOCUS = ['[role="grid"] button[tabindex="0"]', "button"];
// A phone's pressed hour or its first, the desktop's hour field, or with neither "Back to days".
const TIMES_FOCUS = [
  '[aria-pressed="true"]',
  '[data-slot="toggle-group-item"]',
  "input",
  "button",
];

export type WhenEvent = Pick<
  EventDetail,
  "endsOn" | "slotMinutes" | "startsOn" | "timeZone"
>;

// Picks a new time for a meeting: a day first, then a time on it. Days when no panel or
// room is free are greyed out, and such times left out, without the manual override; the
// guests' picks are marked.
export const WhenPicker = ({
  event,
  meeting,
  onPick,
  startWithTimes,
  suggested,
}: {
  event: WhenEvent;
  meeting: Meeting;
  onPick: (startsAt: Date) => void;
  // Open on the meeting's own day and its times, skipping the calendar.
  startWithTimes: boolean;
  suggested: Date[];
}) => {
  const { weekStartsOn } = useFormat();
  const wide = useWideTimetable();
  const switchId = useId();
  const labelId = useId();
  const [currentDay = "", currentClock = ""] = toZonedClockTime(
    meeting.startsAt,
    event.timeZone
  ).split("T");
  const [day, setDay] = useState(currentDay);
  const [showTimes, setShowTimes] = useState(startWithTimes);
  // Focus follows from step to step, but opening the picker leaves it alone.
  const [moved, setMoved] = useState(false);
  const [override, setOverride] = useState(false);
  const times = useQuery(
    orpc.meetingEdit.times.queryOptions({
      input: { eventId: meeting.eventId, meetingId: meeting.id },
    })
  );

  const available = byDay(times.data ?? [], event.timeZone);
  const chosen = byDay(suggested, event.timeZone);
  const first = event.startsOn;
  const last = lastDay(event);
  const none = new Set<number>();

  const outsideEvent = (date: Date): boolean => {
    const iso = toIsoDate(date);

    return iso < first || iso > last;
  };
  const unavailable = (date: Date): boolean => !available.has(toIsoDate(date));
  const isDisabled = (date: Date): boolean =>
    outsideEvent(date) || (!override && unavailable(date));
  const backToDays = () => {
    setMoved(true);
    setShowTimes(false);
  };
  const pickDay = (date: Date | undefined) => {
    if (date === undefined) {
      return;
    }

    setDay(toIsoDate(date));
    setMoved(true);
    setShowTimes(true);
  };
  const pickTime = (minutes: number) => {
    onPick(fromZonedClockTime(day, minutes, event.timeZone));
  };

  return (
    <div className={cn("flex flex-col", wide && "w-72")}>
      {times.data === undefined ? (
        <p className="text-muted-foreground flex items-center gap-2 p-4 text-sm">
          <Spinner aria-hidden="true" />
          Finding free times…
        </p>
      ) : (
        <>
          <WhenStep
            focusOn={CALENDAR_FOCUS}
            open={!showTimes}
            takesFocus={moved}
          >
            <DateCalendar
              className={wide ? "w-full" : "w-full p-1 pb-2"}
              components={wide ? WIDE_CALENDAR : PHONE_CALENDAR}
              defaultMonth={fromIsoDate(day)}
              disabled={isDisabled}
              endMonth={fromIsoDate(last)}
              large={!wide}
              mode="single"
              modifiers={{
                chosen: (date) => chosen.has(toIsoDate(date)),
                unavailable,
              }}
              modifiersClassNames={{
                unavailable: "text-muted-foreground opacity-50",
              }}
              onSelect={pickDay}
              required
              selected={fromIsoDate(day)}
              startMonth={fromIsoDate(first)}
              weekStartsOn={weekStartsOn}
            />
          </WhenStep>
          <WhenStep focusOn={TIMES_FOCUS} open={showTimes} takesFocus={moved}>
            <DayTimes
              available={available.get(day) ?? none}
              chosen={chosen.get(day) ?? none}
              current={day === currentDay ? minutesOfDay(currentClock) : null}
              day={day}
              key={day}
              onBack={backToDays}
              onPick={pickTime}
              override={override}
              slotMinutes={event.slotMinutes}
              wide={wide}
            />
          </WhenStep>
        </>
      )}
      <div
        className={cn(
          "flex items-center gap-2 border-t px-3",
          wide ? "py-2" : "min-h-11"
        )}
      >
        <Switch
          aria-labelledby={labelId}
          checked={override}
          id={switchId}
          onCheckedChange={setOverride}
          size={wide ? "sm" : "default"}
        />
        <Label
          className={wide ? undefined : "flex-1 self-stretch"}
          htmlFor={switchId}
          id={labelId}
        >
          Manual override
        </Label>
      </div>
    </div>
  );
};
