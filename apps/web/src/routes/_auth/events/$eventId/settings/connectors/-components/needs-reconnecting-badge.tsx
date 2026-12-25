import { Badge } from "@bmc/ui/components/badge";
import { TriangleAlertIcon } from "lucide-react";

export const NeedsReconnectingBadge = () => (
  <Badge variant="destructive">
    <TriangleAlertIcon aria-hidden="true" data-icon="inline-start" />
    Needs reconnecting
  </Badge>
);
