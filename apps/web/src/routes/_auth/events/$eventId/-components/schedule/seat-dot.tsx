import { Button } from "@bmc/ui/components/button";
import { XIcon } from "lucide-react";

import { TeamSwatch } from "@/components/event/team-swatch";
import { WithTooltip } from "@/components/with-tooltip";

// The dot at the start of an interviewer's tag, in the team's colour. Hovering the seat
// (a `group/cell`) or focusing it turns the dot into a ×, which clears the seat.
export const SeatDot = ({
  disabled,
  label,
  onClear,
  teamIndex,
  teamName,
}: {
  disabled: boolean;
  label: string;
  onClear: () => void;
  teamIndex: number | null;
  // The team the seat covers, named in the tooltip; null when it covers no one team.
  teamName: string | null;
}) => (
  <WithTooltip
    label={
      teamName === null
        ? "Clear interviewer"
        : `${teamName} · Clear interviewer`
    }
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
        <TeamSwatch index={teamIndex ?? -1} />
      </span>
      <XIcon
        aria-hidden="true"
        className="hidden group-focus-within/cell:block group-hover/cell:block"
      />
    </Button>
  </WithTooltip>
);
