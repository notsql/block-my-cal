import { GuestStatus } from "@bmc/models/guest";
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
  GuestStatus,
  { className?: string; icon: LucideIcon }
> = {
  [GuestStatus.Invited]: { icon: MailIcon },
  [GuestStatus.Submitted]: { icon: ClockIcon },
  [GuestStatus.Drafted]: { icon: CalendarIcon },
  [GuestStatus.Sent]: { icon: SendIcon },
  [GuestStatus.Accepted]: {
    className: "fill-primary text-primary-foreground",
    icon: CircleCheckIcon,
  },
  [GuestStatus.Unassigned]: {
    className: "text-destructive",
    icon: CircleAlertIcon,
  },
  [GuestStatus.Cancelled]: { icon: CircleXIcon },
};
