import { MemberRole } from "@bmc/models/event-member";

export const ROLE_LABELS: Record<MemberRole, string> = {
  [MemberRole.Host]: "Host",
  [MemberRole.Organiser]: "Organiser",
};
