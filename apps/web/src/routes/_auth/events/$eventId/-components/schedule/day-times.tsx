import { Button } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";
import { ChevronLeftIcon } from "lucide-react";
import { useState } from "react";

import { useFormat } from "@/components/use-format";
import type { ClockParts } from "@/lib/clock-parts";
import { formatMinute, fromClockParts, toClockParts } from "@/lib/clock-parts";

import { gridStarts } from "./start-times";
import { TimeFields } from "./time-fields";

// The value they all are; null when they differ or there are none.
const onlyOne = (values: number[]): number | null => {
  const [first = null, ...others] = new Set(values);

  return others.length === 0 ? first : null;
};

// An hour alone reads as on the hour, so a start at any other minute is spelled out, as is one
// that would move the meeting off its own minute.
const isSpelledOut = (
  shared: number | null,
  start: ClockParts | null
): boolean => shared !== null && (shared !== 0 || (start?.minute ?? 0) !== 0);

// The second step: the hour, then the minute, from the day's available starts, or from
// every start on the slot grid with the manual override on.
export const DayTimes = ({
  available,
  chosen,
  current,
  day,
  onBack,
  onPick,
  override,
  slotMinutes,
  wide,
}: {
  available: Set<number>;
  // The starts the guests picked.
  chosen: Set<number>;
  // The meeting's own start, when it is on this day.
  current: number | null;
  day: string;
  onBack: () => void;
  onPick: (minutes: number) => void;
  override: boolean;
  slotMinutes: number;
  // False on a phone.
  wide: boolean;
}) => {
  const { formatDayHeading, formatHour, formatTime } = useFormat();
  const start = current === null ? null : toClockParts(current);
  const [hour, setHour] = useState(start?.hour ?? null);
  const [chosenMinute, setChosenMinute] = useState(start?.minute ?? null);

  const starts = override ? gridStarts(slotMinutes) : [...available];
  const offered = starts.toSorted((a, b) => a - b);
  const hours = [...new Set(offered.map((offer) => toClockParts(offer).hour))];
  const minutesIn = (wanted: number | null): number[] =>
    offered
      .map(toClockParts)
      .filter((parts) => parts.hour === wanted)
      .map((parts) => parts.minute);
  const minutes = minutesIn(hour);
  // The one minute every start in the day has, if so: there is then only the hour to choose.
  const shared = onlyOne(offered.map((offer) => toClockParts(offer).minute));
  const minute = shared ?? chosenMinute;

  const picks = [...chosen].map(toClockParts);
  const pickedHours = new Set(picks.map((parts) => parts.hour));
  const pickedMinutes = new Set(
    picks.filter((parts) => parts.hour === hour).map((parts) => parts.minute)
  );

  const time =
    hour === null || minute === null ? null : fromClockParts({ hour, minute });
  const canSet = time !== null && time !== current && offered.includes(time);

  const chooseHour = (next: number) => {
    const choices = minutesIn(next);
    const keeps = minute !== null && choices.includes(minute);

    setHour(next);
    setChosenMinute(keeps ? minute : onlyOne(choices));
  };
  const submit = () => {
    if (time === null) {
      return;
    }

    onPick(time);
  };

  const hourProps = {
    format: formatHour,
    label: "Hour",
    onChange: chooseHour,
    options: hours,
    picked: pickedHours,
    value: hour,
  };
  const minuteProps = {
    format: formatMinute,
    label: "Minute",
    onChange: setChosenMinute,
    options: minutes,
    picked: pickedMinutes,
    value: minute,
  };

  return (
    <div className={cn("flex flex-col gap-3", wide ? "p-3" : "p-1")}>
      <div className="flex items-center gap-1">
        <Button
          aria-label="Back to days"
          className={wide ? undefined : "size-11"}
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
      {offered.length === 0 ? (
        <p className="text-muted-foreground text-sm">
          No free times on this day.
        </p>
      ) : (
        <>
          <TimeFields
            emptyText={override ? undefined : "Not a free time."}
            hour={hourProps}
            minute={shared === null ? minuteProps : null}
            wide={wide}
          />
          {canSet && isSpelledOut(shared, start) ? (
            <p className="text-muted-foreground text-sm tabular-nums">
              Starts at {formatTime(time)}
            </p>
          ) : null}
          <Button
            className={wide ? undefined : "h-11 w-full"}
            disabled={!canSet}
            onClick={submit}
          >
            Set time
          </Button>
        </>
      )}
    </div>
  );
};
