import type { VisibleGuestStatus } from "@bmc/models/guest";
import { Badge } from "@bmc/ui/components/badge";

import { GUEST_STATUS_LABELS } from "../guest-status-labels";
import { GUEST_STATUS_ICONS } from "./guest-status-icons";

const LABELS = new Map(GUEST_STATUS_LABELS);

export const GuestStatusBadge = ({
  status,
}: {
  status: VisibleGuestStatus;
}) => {
  const { className, icon: Icon } = GUEST_STATUS_ICONS[status];

  return (
    <Badge className="text-muted-foreground" variant="outline">
      <Icon aria-hidden="true" className={className} data-icon="inline-start" />
      {LABELS.get(status)}
    </Badge>
  );
};
