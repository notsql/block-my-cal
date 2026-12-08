export const GuestStatus = {
  Invited: "invited",
  Submitted: "submitted",
  Drafted: "drafted",
  Sent: "sent",
  Accepted: "accepted",
  Unassigned: "unassigned",
  Cancelled: "cancelled",
} as const;
export type GuestStatus = (typeof GuestStatus)[keyof typeof GuestStatus];
