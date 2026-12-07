export const GUEST_STATUSES = [
  "invited",
  "submitted",
  "drafted",
  "sent",
  "accepted",
  "unassigned",
  "cancelled",
] as const;
export type GuestStatus = (typeof GUEST_STATUSES)[number];
