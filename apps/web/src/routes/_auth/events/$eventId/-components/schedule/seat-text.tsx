import { cn } from "@bmc/ui/lib/utils";
import { ClockAlertIcon } from "lucide-react";

import { teamTintClass } from "@/components/event/team-hue";
import { TeamSwatch } from "@/components/event/team-swatch";

import { nameOf } from "./host-groups";
import { EMPTY_TAG, TAG_VALUE } from "./inline-trigger";
import type { Meeting } from "./meeting-types";

// A seat while guests are being selected: ManagedSeat's tag as plain text. The clear
// border and padding stand in for the field's own, so nothing moves when it goes.
export const SeatText = ({
  busy,
  host,
  teamIndex,
  teamName,
}: {
  busy: boolean;
  host: Meeting["hosts"][number] | null;
  teamIndex: number | null;
  teamName: string | null;
}) => {
  if (host === null) {
    return (
      <span className="flex h-8 items-center border border-transparent pr-6">
        <span className={EMPTY_TAG}>
          <span className="sr-only">No interviewer</span>
        </span>
      </span>
    );
  }

  const name = nameOf(host);

  return (
    <span className="relative inline-flex max-w-full">
      <span className="flex h-8 min-w-0 items-center border border-transparent pr-6">
        <span
          className={cn(
            TAG_VALUE,
            "flex min-w-0 items-center",
            teamTintClass(teamIndex),
            busy ? "text-destructive" : undefined
          )}
        >
          <span className="truncate">{name}</span>
        </span>
      </span>
      <span className="absolute top-1/2 left-1 flex size-5 -translate-y-1/2 items-center justify-center">
        {busy ? (
          <ClockAlertIcon
            aria-label={`${name} is busy at this time`}
            className="text-destructive size-3.5"
            role="img"
          />
        ) : (
          <span
            aria-label={teamName ?? "No one team"}
            className="flex"
            role="img"
          >
            <TeamSwatch index={teamIndex ?? -1} />
          </span>
        )}
      </span>
    </span>
  );
};
