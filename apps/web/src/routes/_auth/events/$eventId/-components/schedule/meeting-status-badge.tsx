import { MeetingStatus } from "@bmc/models/meeting";
import { Badge } from "@bmc/ui/components/badge";

const BADGES = {
  [MeetingStatus.Draft]: { label: "Draft", variant: "secondary" },
  [MeetingStatus.Sent]: { label: "Sent", variant: "outline" },
  [MeetingStatus.Cancelled]: { label: "Cancelled", variant: "outline" },
} as const;

export const MeetingStatusBadge = ({ status }: { status: MeetingStatus }) => (
  <Badge variant={BADGES[status].variant}>{BADGES[status].label}</Badge>
);
