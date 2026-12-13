import { Button } from "@bmc/ui/components/button";
import { ClockAlertIcon, XIcon } from "lucide-react";

import { TeamSwatch } from "@/components/event/team-swatch";
import { WithTooltip } from "@/components/with-tooltip";

// The dot at the start of an interviewer's tag, in the team's colour, or a red clock when
// they are busy at the meeting's time. Hovering the seat (a `group/cell`) or focusing it
// turns either into a ×, which clears the seat.
export const SeatDot = ({
  busy,
  disabled,
  label,
  onClear,
  teamIndex,
  teamName,
}: {
  // What makes the interviewer busy, e.g. "Hedy Lamarr is busy at this time"; null if free.
  busy: string | null;
  disabled: boolean;
  label: string;
  onClear: () => void;
  teamIndex: number | null;
  // The team the seat covers, named in the tooltip; null when it covers no one team.
  teamName: string | null;
}) => (
  <WithTooltip
    label={[busy ?? teamName, "Clear interviewer"]
      .filter((part) => part !== null)
      .join(" · ")}
  >
    <Button
      aria-label={label}
      className="size-5 rounded-full"
      disabled={disabled}
      onClick={onClear}
      size="icon-xs"
      variant="ghost"
    >
      <span className="flex group-focus-within/cell:hidden group-hover/cell:hidden">
        {busy === null ? (
          <TeamSwatch index={teamIndex ?? -1} />
        ) : (
          <ClockAlertIcon
            aria-label={busy}
            className="text-destructive size-3.5"
            role="img"
          />
        )}
      </span>
      <XIcon
        aria-hidden="true"
        className="hidden group-focus-within/cell:block group-hover/cell:block"
      />
    </Button>
  </WithTooltip>
);
