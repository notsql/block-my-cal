import { TriangleAlertIcon } from "lucide-react";

import { WithTooltip } from "@/components/with-tooltip";

// Something on the meeting to look at: a busy interviewer or room, an empty seat, or a
// panel that fell apart. Red, not amber, since amber is a team's colour.
export const WarningIcon = ({ label }: { label: string }) => (
  <WithTooltip label={label}>
    <TriangleAlertIcon
      aria-label={label}
      className="text-destructive size-3.5 shrink-0"
      role="img"
    />
  </WithTooltip>
);
