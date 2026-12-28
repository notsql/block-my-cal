import { MemberRole } from "@bmc/models/event-member";
import { UserRoundCogIcon, UserRoundIcon } from "lucide-react";

export const ROLE_CHOICES = [
  { value: MemberRole.Host, label: "Host", icon: UserRoundIcon },
  { value: MemberRole.Organiser, label: "Organiser", icon: UserRoundCogIcon },
];
