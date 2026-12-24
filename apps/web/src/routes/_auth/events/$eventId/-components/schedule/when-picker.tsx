import { TimeFormat } from "@bmc/models/user";
import { Button } from "@bmc/ui/components/button";
import { Calendar } from "@bmc/ui/components/calendar";
import { Label } from "@bmc/ui/components/label";
import { Spinner } from "@bmc/ui/components/spinner";
import { Switch } from "@bmc/ui/components/switch";
import { cn } from "@bmc/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeftIcon } from "lucide-react";
import type { MouseEvent } from "react";
import { useId, useState } from "react";

import { useFormat } from "@/components/use-format";
import { fromIsoDate, toIsoDate } from "@/lib/iso-date";
import {
  fromZonedClockTime,
  minutesOfDay,
  toZonedClockTime,
} from "@/lib/zoned-clock-time";
import { orpc } from "@/utils/orpc";

import type { EventDetail } from "../event-detail";
import type { Meeting } from "./meeting-types";

export type WhenEvent = Pick<
  EventDetail,
  "endsOn" | "slotMinutes" | "startsOn" | "timeZone"
>;

const MINUTES_PER_DAY = 1440;
const MS_PER_DAY = 86_400_000;
// An event with no end date offers four weeks of days.
const OPEN_ENDED_DAYS = 28;

const lastDay = (event: WhenEvent): string =>
  event.endsOn ??
  new Date(
    new Date(event.startsOn).getTime() + (OPEN_ENDED_DAYS - 1) * MS_PER_DAY
  )
    .toISOString()
    .slice(0, 10);

// Instants as "YYYY-MM-DD" → the starts on that day in minutes after midnight, in the event's zone.
const byDay = (
  instants: Date[],
  timeZone: string
): Map<string, Set<number>> => {
  const days = new Map<string, Set<number>>();

  for (const instant of instants) {
    const [day = "", clock = ""] = toZonedClockTime(instant, timeZone).split(
      "T"
    );
    const times = days.get(day) ?? new Set<number>();

    times.add(minutesOfDay(clock));
    days.set(day, times);
  }

  return days;
};

// Every start on the event's slot grid in a day.
const dayTimes = (slotMinutes: number): number[] => {
  const times: number[] = [];

  for (let minutes = 0; minutes < MINUTES_PER_DAY; minutes += slotMinutes) {
    times.push(minutes);
  }

  return times;
};

interface DayTimesProps {
  available: Set<number>;
  chosen: Set<number>;
  current: number | null;
  day: string;
  onBack: () => void;
  onPick: (minutes: number) => void;
  override: boolean;
  slotMinutes: number;
}

// The second step: the day's times, those the meeting cannot be held at greyed out.
const DayTimes = ({
  available,
  chosen,
  current,
  day,
  onBack,
  onPick,
  override,
  slotMinutes,
}: DayTimesProps) => {
  const { formatDayHeading, formatTime, timeFormat } = useFormat();
  const pick = (event: MouseEvent<HTMLButtonElement>) => {
    onPick(Number(event.currentTarget.dataset.minutes));
  };

  return (
    <div className="flex w-72 flex-col gap-2 p-3">
      <div className="flex items-center gap-1">
        <Button
          aria-label="Back to days"
          onClick={onBack}
          size="icon-sm"
          variant="ghost"
        >
          <ChevronLeftIcon aria-hidden="true" />
        </Button>
        <span className="text-sm font-medium tabular-nums">
          {formatDayHeading(day)}
        </span>
      </div>
      <div
        className={cn(
          "grid max-h-64 gap-1 overflow-y-auto",
          timeFormat === TimeFormat.TwelveHour ? "grid-cols-3" : "grid-cols-4"
        )}
      >
        {dayTimes(slotMinutes).map((minutes) => {
          const label = formatTime(minutes);
          const free = available.has(minutes);
          const picked = chosen.has(minutes);

          return (
            <Button
              aria-label={picked ? `${label}, guest's pick` : label}
              className={cn(
                "tabular-nums",
                !free && "text-muted-foreground opacity-50"
              )}
              data-minutes={minutes}
              disabled={!(free || override)}
              key={minutes}
              onClick={pick}
              size="sm"
              variant={minutes === current ? "default" : "ghost"}
            >
              {label}
              {picked ? (
                <span
                  aria-hidden="true"
                  className="bg-primary size-1.5 rounded-full"
                />
              ) : null}
            </Button>
          );
        })}
      </div>
    </div>
  );
};

// Picks a new time for a meeting: a day first, then a time on it. Days and times when no
// panel or room is free are greyed out and need the manual override; the guests' picks
// are marked.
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
  const switchId = useId();
  const labelId = useId();
  const [currentDay = "", currentClock = ""] = toZonedClockTime(
    meeting.startsAt,
    event.timeZone
  ).split("T");
  const [day, setDay] = useState<string | null>(
    startWithTimes ? currentDay : null
  );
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
    setDay(null);
  };
  const pickDay = (date: Date | undefined) => {
    if (date === undefined) {
      return;
    }

    setDay(toIsoDate(date));
  };
  const pickTime = (minutes: number) => {
    if (day === null) {
      return;
    }

    onPick(fromZonedClockTime(day, minutes, event.timeZone));
  };

  return (
    <div className="flex flex-col">
      {times.data === undefined ? (
        <p className="text-muted-foreground flex items-center gap-2 p-4 text-sm">
          <Spinner aria-hidden="true" />
          Finding free times…
        </p>
      ) : null}
      {times.data !== undefined && day === null ? (
        <Calendar
          defaultMonth={fromIsoDate(currentDay)}
          disabled={isDisabled}
          mode="single"
          modifiers={{
            chosen: (date) => chosen.has(toIsoDate(date)),
            unavailable,
          }}
          modifiersClassNames={{
            chosen: "font-semibold underline underline-offset-4",
            unavailable: "text-muted-foreground opacity-50",
          }}
          onSelect={pickDay}
          required
          selected={fromIsoDate(currentDay)}
          weekStartsOn={weekStartsOn}
        />
      ) : null}
      {times.data !== undefined && day !== null ? (
        <DayTimes
          available={available.get(day) ?? none}
          chosen={chosen.get(day) ?? none}
          current={day === currentDay ? minutesOfDay(currentClock) : null}
          day={day}
          onBack={backToDays}
          onPick={pickTime}
          override={override}
          slotMinutes={event.slotMinutes}
        />
      ) : null}
      <div className="flex items-center gap-2 border-t px-3 py-2">
        <Switch
          aria-labelledby={labelId}
          checked={override}
          id={switchId}
          onCheckedChange={setOverride}
          size="sm"
        />
        <Label htmlFor={switchId} id={labelId}>
          Manual override
        </Label>
      </div>
    </div>
  );
};
