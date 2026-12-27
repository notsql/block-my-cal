import { VisibleGuestStatus } from "@bmc/models/guest";
import type { LucideIcon } from "lucide-react";
import {
  CalendarIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  CircleXIcon,
  ClockIcon,
  MailIcon,
  SendIcon,
} from "lucide-react";

// Only two carry colour: cobalt marks a settled meeting, red one that needs the organiser.
export const GUEST_STATUS_ICONS: Record<
  VisibleGuestStatus,
  { className?: string; icon: LucideIcon }
> = {
  [VisibleGuestStatus.Invited]: { icon: MailIcon },
  [VisibleGuestStatus.Submitted]: { icon: ClockIcon },
  [VisibleGuestStatus.Drafted]: { icon: CalendarIcon },
  [VisibleGuestStatus.Sent]: { icon: SendIcon },
  [VisibleGuestStatus.Accepted]: {
    className: "fill-primary text-primary-foreground",
    icon: CircleCheckIcon,
  },
  [VisibleGuestStatus.Unassigned]: {
    className: "text-destructive",
    icon: CircleAlertIcon,
  },
  [VisibleGuestStatus.Cancelled]: { icon: CircleXIcon },
};
