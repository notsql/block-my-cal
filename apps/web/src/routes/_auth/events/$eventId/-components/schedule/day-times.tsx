import { Button } from "@bmc/ui/components/button";
import { cn } from "@bmc/ui/lib/utils";
import { ChevronLeftIcon } from "lucide-react";
import { useState } from "react";

import { ClockButtons } from "@/components/clock-buttons";
import { ClockSelect } from "@/components/clock-select";
import { useFormat } from "@/components/use-format";
import { formatMinute, fromClockParts, toClockParts } from "@/lib/clock-parts";

import { gridStarts } from "./start-times";

// The second step: the hour, then the minute, from the day's available starts, or from
// every start on the slot grid with the manual override on. Typed or picked from lists,
// or on a phone pressed as large buttons.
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
  const { formatDayHeading, formatHour } = useFormat();
  const start = current === null ? null : toClockParts(current);
  const [hour, setHour] = useState(start?.hour ?? null);
  const [minute, setMinute] = useState(start?.minute ?? null);

  const offered = override
    ? gridStarts(slotMinutes)
    : [...available].toSorted((a, b) => a - b);
  const hours = [...new Set(offered.map((offer) => toClockParts(offer).hour))];
  const minutesIn = (wanted: number | null): number[] =>
    offered
      .map(toClockParts)
      .filter((parts) => parts.hour === wanted)
      .map((parts) => parts.minute);
  const minutes = minutesIn(hour);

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
    const [only = null] = choices.length === 1 ? choices : [];
    const keeps = minute !== null && choices.includes(minute);

    setHour(next);
    setMinute(keeps ? minute : only);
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
    onChange: setMinute,
    options: minutes,
    picked: pickedMinutes,
    value: minute,
  };
  const emptyText = override ? undefined : "Not a free time.";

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
          {wide ? (
            <div className="flex items-center gap-2">
              <ClockSelect
                {...hourProps}
                emptyText={emptyText}
                placeholder="HH"
              />
              <span aria-hidden="true">:</span>
              <ClockSelect
                {...minuteProps}
                disabled={minutes.length === 0}
                emptyText={emptyText}
                placeholder="MM"
              />
            </div>
          ) : (
            <ClockButtons {...hourProps} />
          )}
          {wide || minutes.length === 0 ? null : (
            <ClockButtons {...minuteProps} />
          )}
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
