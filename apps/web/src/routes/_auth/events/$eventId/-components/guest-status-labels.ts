import { VisibleGuestStatus } from "@bmc/models/guest";

// In the order a guest moves through them.
export const GUEST_STATUS_LABELS: [VisibleGuestStatus, string][] = [
  [VisibleGuestStatus.Invited, "Invited"],
  [VisibleGuestStatus.Submitted, "Waiting for a meeting"],
  [VisibleGuestStatus.Drafted, "Scheduled"],
  [VisibleGuestStatus.Sent, "Contacted"],
  [VisibleGuestStatus.Accepted, "Confirmed"],
  [VisibleGuestStatus.Unassigned, "No slot found"],
  [VisibleGuestStatus.Cancelled, "Cancelled"],
];
