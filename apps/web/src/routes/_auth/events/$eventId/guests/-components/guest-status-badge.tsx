import { GuestStatus } from "@bmc/models/guest";
import { Badge } from "@bmc/ui/components/badge";

import { GUEST_STATUS_LABELS } from "../../-components/guest-status-labels";

type BadgeVariant = "default" | "destructive" | "outline" | "secondary";

// Ink marks a settled meeting, red one that needs the organiser.
const VARIANT: Record<GuestStatus, BadgeVariant> = {
  [GuestStatus.Invited]: "outline",
  [GuestStatus.Submitted]: "secondary",
  [GuestStatus.Drafted]: "secondary",
  [GuestStatus.Sent]: "outline",
  [GuestStatus.Accepted]: "default",
  [GuestStatus.Unassigned]: "destructive",
  [GuestStatus.Cancelled]: "outline",
};

const LABELS = new Map(GUEST_STATUS_LABELS);

export const GuestStatusBadge = ({ status }: { status: GuestStatus }) => (
  <Badge variant={VARIANT[status]}>{LABELS.get(status)}</Badge>
);
