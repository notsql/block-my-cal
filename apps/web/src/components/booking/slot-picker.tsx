import { Alert, AlertDescription } from "@bmc/ui/components/alert";
import { FieldError } from "@bmc/ui/components/field";
import { Skeleton } from "@bmc/ui/components/skeleton";

import { errorMessage } from "@/lib/error-message";

import { SlotDayGroup } from "./slot-day-group";
import { groupSlotsByDay } from "./slot-days";
import { ZoneSwitch } from "./zone-switch";

const EMPTY_CLASS =
  "text-muted-foreground rounded-xl border border-dashed px-4 py-6 text-center text-sm";

export const SlotPicker = ({
  error,
  eventTimeZone,
  hasTeams,
  inEventZone,
  loadError,
  localTimeZone,
  onInEventZoneChange,
  onPickedChange,
  picked,
  slots,
}: {
  error: string | null;
  eventTimeZone: string;
  hasTeams: boolean;
  inEventZone: boolean;
  loadError: unknown;
  localTimeZone: string;
  onInEventZoneChange: (inEventZone: boolean) => void;
  onPickedChange: (update: (picked: Set<string>) => Set<string>) => void;
  picked: Set<string>;
  slots: Date[] | undefined;
}) => {
  const shownZone = inEventZone ? eventTimeZone : localTimeZone;
  const days = groupSlotsByDay(slots ?? [], shownZone);

  // A day's group reports only its own times; the rest of the picks stay.
  const changeDay = (dayValues: string[], pickedValues: string[]) => {
    onPickedChange((current) => {
      const next = new Set(
        [...current].filter((value) => !dayValues.includes(value))
      );

      for (const value of pickedValues) {
        next.add(value);
      }

      return next;
    });
  };

  const body = () => {
    if (!hasTeams) {
      return (
        <p className={EMPTY_CLASS}>Choose who you'd like to meet first.</p>
      );
    }

    if (loadError) {
      return (
        <Alert variant="destructive">
          <AlertDescription>
            {errorMessage(loadError, "We couldn't load the times. Try again.")}
          </AlertDescription>
        </Alert>
      );
    }

    if (slots === undefined) {
      return <Skeleton className="h-32 w-full" />;
    }

    if (days.length === 0) {
      return (
        <p className={EMPTY_CLASS}>
          No times are free for these teams. Try choosing others.
        </p>
      );
    }

    return (
      <div className="flex flex-col gap-5">
        {days.map((day) => (
          <SlotDayGroup
            day={day}
            key={day.day}
            onChange={changeDay}
            picked={picked}
          />
        ))}
      </div>
    );
  };

  return (
    <section aria-labelledby="times-heading" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-semibold" id="times-heading">
          When are you free?
        </h2>
        <p className="text-muted-foreground text-sm">
          Pick every time that works: the more you pick, the sooner we can find
          you a meeting. Times are in {shownZone}.
        </p>
      </div>
      {localTimeZone === eventTimeZone ? null : (
        <ZoneSwitch
          checked={inEventZone}
          eventTimeZone={eventTimeZone}
          onCheckedChange={onInEventZoneChange}
        />
      )}
      {body()}
      {error === null ? null : <FieldError>{error}</FieldError>}
    </section>
  );
};
