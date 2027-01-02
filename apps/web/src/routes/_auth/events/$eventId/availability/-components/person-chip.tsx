import { Toggle } from "@bmc/ui/components/toggle";
import { cn } from "@bmc/ui/lib/utils";

import { EmailText } from "@/components/email-text";
import { useWideTimetable } from "@/components/timetable/use-wide-timetable";

import type { ComparisonPerson } from "./comparison-person";

// One person in the legend, pressed while they are being compared.
export const PersonChip = ({
  hasNoTimes,
  isFaded,
  isPreviewed,
  onPressedChange,
  person,
  pressed,
}: {
  // They have marked none, on any day.
  hasNoTimes: boolean;
  // Not free in the slot hovered or tapped.
  isFaded: boolean;
  // Their times alone are on show.
  isPreviewed: boolean;
  onPressedChange: (pressed: boolean) => void;
  person: ComparisonPerson;
  pressed: boolean;
}) => {
  const wide = useWideTimetable();

  return (
    <Toggle
      className={cn(
        "bg-background text-muted-foreground aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground aria-pressed:hover:bg-primary/80 aria-pressed:hover:text-primary-foreground max-w-full rounded-full text-xs transition-colors duration-200",
        isFaded &&
          "aria-pressed:border-primary/15 aria-pressed:bg-primary/15 aria-pressed:text-primary",
        isPreviewed && "border-foreground aria-pressed:border-foreground"
      )}
      onPressedChange={onPressedChange}
      pressed={pressed}
      size="sm"
      variant="outline"
    >
      {person.isEmail ? (
        <EmailText email={person.name} />
      ) : (
        <span className="max-w-56 truncate" title={person.name}>
          {person.name}
        </span>
      )}
      {hasNoTimes ? (
        <>
          {" "}
          <span className="shrink-0 font-normal">
            {wide ? "(no availability marked)" : "(none marked)"}
          </span>
        </>
      ) : null}
    </Toggle>
  );
};
